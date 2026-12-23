import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

import { searchVideo, videoExists, QuotaExceededError } from "../videos/youtube.js";

export const VIDEOS_FILE = new URL("../data/videos.json", import.meta.url);
export const OVERRIDES_FILE = new URL("../data/video-overrides.json", import.meta.url);
const EXERCISES_FILE = new URL("../data/exercises.json", import.meta.url);

const sortKeys = (obj) => Object.fromEntries(Object.entries(obj).sort(([a], [b]) => (a < b ? -1 : 1)));
export const readJson = async (file) => JSON.parse(await readFile(file, "utf8"));
const writeVideos = (videos) => writeFile(VIDEOS_FILE, JSON.stringify(sortKeys(videos), null, 2) + "\n");

// Words that say nothing about which exercise a video shows.
const NOISE = new Set(["barbell", "dumbbell", "cable", "kettlebell", "machine", "exercise", "how", "the", "with", "and", "for", "your", "form", "proper", "workout", "beginner"]);
const words = (text) =>
	text
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, " ")
		.split(" ")
		.map((w) => w.replace(/s$/, ""))
		.filter((w) => w.length > 2 && !NOISE.has(w));

// Saved videos whose title shares no meaningful word with the exercise name: a
// cheap hint for a person to check, not proof of a wrong match. Overridden ones are skipped.
export function doubtfulMatches({ exercises, videos, overrides }) {
	return exercises
		.filter((e) => videos[e.slug] && !(e.slug in overrides))
		.filter((e) => {
			const title = new Set(words(videos[e.slug].title));
			return !words(e.name).some((w) => title.has(w));
		})
		.map((e) => ({ slug: e.slug, name: e.name, title: videos[e.slug].title }))
		.sort((a, b) => (a.name < b.name ? -1 : 1));
}

// Searches YouTube for exercises that have no video yet, at most `limit` per run
// (the free quota allows about 100 searches a day). Never loses what it already found.
export async function findVideos({ exercises, videos, overrides, apiKey, fetch, limit = 95 }) {
	const result = { ...videos };
	const todo = exercises
		.filter((e) => !(e.slug in videos) && !(e.slug in overrides))
		.sort((a, b) => (a.name < b.name ? -1 : 1));
	let found = 0;
	let missing = 0;
	let searched = 0;
	let stoppedForQuota = false;
	let error = null;
	for (const exercise of todo.slice(0, limit)) {
		try {
			const video = await searchVideo(exercise.name, { apiKey, fetch });
			result[exercise.slug] = video;
			if (video) found++;
			else missing++;
			searched++;
		} catch (err) {
			// Stop on any error, but never lose what this run already found.
			if (err instanceof QuotaExceededError) stoppedForQuota = true;
			else error = err.message;
			break;
		}
	}
	return { videos: result, found, missing, remaining: todo.length - searched, stoppedForQuota, error };
}

async function checkSaved() {
	const videos = await readJson(VIDEOS_FILE);
	let checked = 0;
	let removed = 0;
	for (const [slug, video] of Object.entries(videos)) {
		if (!video) continue;
		checked++;
		if (!(await videoExists(video.youtubeId))) {
			delete videos[slug];
			removed++;
		}
	}
	await writeVideos(videos);
	console.log(`${checked} checked, ${removed} removed (they will be searched again).`);
}

async function main() {
	if (process.argv.includes("--check")) return checkSaved();
	if (process.argv.includes("--doubtful")) {
		const exercises = (await readJson(EXERCISES_FILE)).map((r) => ({ slug: r.id, name: r.name }));
		const list = doubtfulMatches({ exercises, videos: await readJson(VIDEOS_FILE), overrides: await readJson(OVERRIDES_FILE) });
		for (const m of list) console.log(`- **${m.name}** (\`${m.slug}\`) → "${m.title}"`);
		return;
	}
	const apiKey = process.env.YOUTUBE_API_KEY;
	if (!apiKey) {
		console.error("Missing YOUTUBE_API_KEY — see server/data/README.md");
		process.exitCode = 1;
		return;
	}
	const exercises = (await readJson(EXERCISES_FILE)).map((r) => ({ slug: r.id, name: r.name }));
	const { videos, found, missing, remaining, stoppedForQuota, error } = await findVideos({
		exercises,
		videos: await readJson(VIDEOS_FILE),
		overrides: await readJson(OVERRIDES_FILE),
		apiKey,
	});
	await writeVideos(videos);
	console.log(`Found ${found} videos (${missing} with no result). ${remaining} exercises left.`);
	if (stoppedForQuota) console.log("Stopped early: today's YouTube quota is used up.");
	if (error) {
		console.error(`Stopped early: ${error}. Saved what was found; check the API key.`);
		process.exitCode = 1;
	}
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
