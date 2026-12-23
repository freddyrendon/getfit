import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { readFile } from "node:fs/promises";
import Exercise from "../models/Exercise.js";
import { toExerciseDoc, seedExercises, IMAGE_BASE } from "../scripts/seed-exercises.js";
import { startTestDb, stopTestDb } from "./helpers/db.js";

const raw = JSON.parse(await readFile(new URL("../data/exercises.json", import.meta.url)));
const sample = raw.find((r) => r.id === "3_4_Sit-Up");

describe("toExerciseDoc", () => {
	it("uses the dataset id as slug and builds full image URLs", () => {
		const doc = toExerciseDoc(sample);
		expect(doc.slug).toBe("3_4_Sit-Up");
		expect(doc.name).toBe("3/4 Sit-Up");
		expect(doc.images[0]).toBe(IMAGE_BASE + "3_4_Sit-Up/0.jpg");
	});

	it("maps a record without images to an empty list", () => {
		expect(toExerciseDoc({ ...sample, images: [] }).images).toEqual([]);
		expect(toExerciseDoc({ ...sample, images: undefined }).images).toEqual([]);
	});
});

describe("seedExercises", () => {
	beforeAll(startTestDb);
	afterAll(stopTestDb);

	it("inserts every exercise once, and a second run adds nothing", async () => {
		const first = await seedExercises(raw);
		expect(first.inserted).toBe(897);
		expect(await Exercise.countDocuments()).toBe(897);

		const second = await seedExercises(raw);
		expect(second.inserted).toBe(0);
		expect(await Exercise.countDocuments()).toBe(897);
	});
});
