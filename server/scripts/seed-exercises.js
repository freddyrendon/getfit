import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import mongoose from "mongoose";

import Exercise from "../models/Exercise.js";
import { loadEnv } from "../config/env.js";

export const IMAGE_BASE = "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/";
export const DATA_FILE = new URL("../data/exercises.json", import.meta.url);

export function toExerciseDoc(raw) {
	return {
		slug: raw.id,
		name: raw.name,
		primaryMuscles: raw.primaryMuscles ?? [],
		secondaryMuscles: raw.secondaryMuscles ?? [],
		equipment: raw.equipment ?? null,
		level: raw.level,
		category: raw.category,
		force: raw.force ?? null,
		mechanic: raw.mechanic ?? null,
		instructions: raw.instructions ?? [],
		images: (raw.images ?? []).map((path) => IMAGE_BASE + path),
	};
}

// videos: found by `npm run find-videos`; overrides: hand fixes that win (null = no video).
export async function seedExercises(rawList, { videos = {}, overrides = {} } = {}) {
	const result = await Exercise.bulkWrite(
		rawList.map((raw) => {
			const doc = toExerciseDoc(raw);
			doc.video = (doc.slug in overrides ? overrides[doc.slug] : videos[doc.slug]) ?? null;
			return { updateOne: { filter: { slug: doc.slug }, update: { $set: doc }, upsert: true } };
		}),
	);
	return { inserted: result.upsertedCount, updated: result.modifiedCount };
}

// Run with: npm run seed
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const { mongodbUri } = loadEnv();
	await mongoose.connect(mongodbUri);
	const raw = JSON.parse(await readFile(DATA_FILE, "utf8"));
	const videos = JSON.parse(await readFile(new URL("../data/videos.json", import.meta.url), "utf8"));
	const overrides = JSON.parse(await readFile(new URL("../data/video-overrides.json", import.meta.url), "utf8"));
	const { inserted, updated } = await seedExercises(raw, { videos, overrides });
	console.log(`Exercises: ${inserted} inserted, ${updated} updated, ${raw.length} total`);
	await mongoose.disconnect();
}
