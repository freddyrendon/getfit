import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import request from "supertest";

import { searchVideo, videoExists, QuotaExceededError } from "../videos/youtube.js";
import { doubtfulMatches, findVideos } from "../scripts/find-videos.js";
import { seedExercises } from "../scripts/seed-exercises.js";
import { createApp } from "../app.js";
import Exercise from "../models/Exercise.js";
import { startTestDb, clearTestDb, stopTestDb } from "./helpers/db.js";

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const item = (id, title = `Video ${id}`) => ({ id: { videoId: id }, snippet: { title, channelTitle: "Coach" } });
const quota = () => json(403, { error: { code: 403, errors: [{ reason: "quotaExceeded" }] } });

describe("searchVideo", () => {
	it("asks for short embeddable videos and maps the first result", async () => {
		let url;
		const fetch = async (u) => ((url = new URL(u)), json(200, { items: [item("abc", "Curl &#39;form&#39; &amp; tips"), item("def")] }));
		const video = await searchVideo("Barbell Curl", { apiKey: "KEY", fetch });
		expect(url.searchParams.get("q")).toBe("Barbell Curl exercise proper form");
		expect(url.searchParams.get("videoEmbeddable")).toBe("true");
		expect(url.searchParams.get("videoDuration")).toBe("short");
		expect(url.searchParams.get("type")).toBe("video");
		expect(url.searchParams.get("key")).toBe("KEY");
		expect(video).toEqual({ youtubeId: "abc", title: "Curl 'form' & tips", channel: "Coach" });
	});

	it("returns null when nothing is found", async () => {
		expect(await searchVideo("x", { apiKey: "k", fetch: async () => json(200, { items: [] }) })).toBeNull();
	});

	it("treats 429 Too Many Requests and a 403 rate limit as out of quota", async () => {
		const tooMany = json(429, { error: { code: 429, errors: [{ reason: "rateLimitExceeded" }] } });
		await expect(searchVideo("x", { apiKey: "k", fetch: async () => tooMany })).rejects.toBeInstanceOf(QuotaExceededError);
		const rate403 = json(403, { error: { code: 403, errors: [{ reason: "rateLimitExceeded" }] } });
		await expect(searchVideo("x", { apiKey: "k", fetch: async () => rate403 })).rejects.toBeInstanceOf(QuotaExceededError);
	});

	it("still reports a bad key as an error, not as quota", async () => {
		const badKey = json(400, { error: { code: 400, errors: [{ reason: "keyInvalid" }] } });
		await expect(searchVideo("x", { apiKey: "k", fetch: async () => badKey })).rejects.not.toBeInstanceOf(QuotaExceededError);
	});

	it("throws QuotaExceededError when the daily quota is used up", async () => {
		await expect(searchVideo("x", { apiKey: "k", fetch: async () => quota() })).rejects.toBeInstanceOf(QuotaExceededError);
	});

	it("decodes numeric HTML entities in titles", async () => {
		const fetch = async () => json(200, { items: [item("x", "Don&#x27;t &#8211; quit")] });
		expect((await searchVideo("x", { apiKey: "k", fetch })).title).toBe("Don't \u2013 quit");
	});

	it("throws on other API errors", async () => {
		await expect(searchVideo("x", { apiKey: "k", fetch: async () => json(500, {}) })).rejects.toThrow("YouTube API error 500");
	});
});

describe("videoExists", () => {
	it("is true for a live video and false for a removed one", async () => {
		expect(await videoExists("abc", { fetch: async () => json(200, { title: "t" }) })).toBe(true);
		expect(await videoExists("gone", { fetch: async () => new Response("Not Found", { status: 404 }) })).toBe(false);
	});

	it("treats 403 and server errors as 'could not check', never as 'gone'", async () => {
		await expect(videoExists("abc", { fetch: async () => new Response("", { status: 403 }) })).rejects.toThrow();
		await expect(videoExists("abc", { fetch: async () => new Response("", { status: 503 }) })).rejects.toThrow();
	});
});

describe("findVideos", () => {
	const exercises = [
		{ slug: "c", name: "Cable Row" },
		{ slug: "a", name: "Arm Circles" },
		{ slug: "b", name: "Bench Press" },
	];
	const counting = () => {
		const calls = [];
		const fetch = async (u) => {
			const q = new URL(u).searchParams.get("q");
			calls.push(q);
			return json(200, { items: [item(`id-${calls.length}`)] });
		};
		return { calls, fetch };
	};

	it("searches at most `limit` exercises, alphabetically, and reports what is left", async () => {
		const { calls, fetch } = counting();
		const result = await findVideos({ exercises, videos: {}, overrides: {}, apiKey: "k", fetch, limit: 2 });
		expect(calls).toEqual(["Arm Circles exercise proper form", "Bench Press exercise proper form"]);
		expect(result.found).toBe(2);
		expect(result.remaining).toBe(1);
		expect(Object.keys(result.videos)).toEqual(["a", "b"]);
	});

	it("skips exercises that already have a video or an override", async () => {
		const { calls, fetch } = counting();
		await findVideos({ exercises, videos: { a: { youtubeId: "x", title: "t", channel: "c" } }, overrides: { b: null }, apiKey: "k", fetch });
		expect(calls).toEqual(["Cable Row exercise proper form"]);
	});

	it("keeps what it found when the quota runs out", async () => {
		let n = 0;
		const fetch = async () => (++n === 2 ? quota() : json(200, { items: [item("first")] }));
		const result = await findVideos({ exercises, videos: {}, overrides: {}, apiKey: "k", fetch });
		expect(result.stoppedForQuota).toBe(true);
		expect(result.videos).toEqual({ a: { youtubeId: "first", title: "Video first", channel: "Coach" } });
		expect(result.remaining).toBe(2);
	});

	it("stops on any other error but keeps what it found, and reports the error", async () => {
		let n = 0;
		const fetch = async () => (++n === 2 ? json(500, {}) : json(200, { items: [item("first")] }));
		const result = await findVideos({ exercises, videos: {}, overrides: {}, apiKey: "k", fetch });
		expect(result.videos).toEqual({ a: { youtubeId: "first", title: "Video first", channel: "Coach" } });
		expect(result.error).toBe("YouTube API error 500");
		expect(result.remaining).toBe(2);
	});

	it("records a search with no result as null so it is not repeated", async () => {
		const fetch = async () => json(200, { items: [] });
		const result = await findVideos({ exercises: [exercises[0]], videos: {}, overrides: {}, apiKey: "k", fetch });
		expect(result.videos).toEqual({ c: null });
		expect(result.missing).toBe(1);
		expect(result.found).toBe(0);
	});
});

describe("videos in the database and API", () => {
	const raw = [
		{ id: "Curl", name: "Curl", level: "beginner", category: "strength", primaryMuscles: ["biceps"], instructions: ["Lift."], images: [] },
		{ id: "Row", name: "Row", level: "beginner", category: "strength", primaryMuscles: ["lats"], instructions: [], images: [] },
		{ id: "Squat", name: "Squat", level: "beginner", category: "strength", primaryMuscles: ["quadriceps"], instructions: [], images: [] },
	];
	const auto = { youtubeId: "auto", title: "Auto", channel: "A" };
	const fixed = { youtubeId: "fixed", title: "Fixed", channel: "F" };
	let app;

	beforeAll(async () => {
		await startTestDb();
		app = createApp({ jwtSecret: "test-secret", clientOrigin: "http://localhost:5173" });
	});
	afterEach(clearTestDb);
	afterAll(stopTestDb);

	it("an override beats the found video, a null override removes it, and no entry means null", async () => {
		await seedExercises(raw, { videos: { Curl: auto, Row: auto }, overrides: { Curl: fixed, Row: null } });
		const video = async (slug) => (await Exercise.findOne({ slug })).video;
		expect(await video("Curl")).toMatchObject(fixed);
		expect(await video("Row")).toBeNull();
		expect(await video("Squat")).toBeNull();
	});

	it("the detail endpoint includes the video and the list does not", async () => {
		await seedExercises(raw, { videos: { Curl: auto } });
		const detail = await request(app).get("/api/exercises/Curl");
		expect(detail.body.video).toEqual(auto);
		const list = await request(app).get("/api/exercises");
		expect(list.body.items[0]).not.toHaveProperty("video");
	});
});

describe("doubtfulMatches", () => {
	const exercises = [
		{ slug: "Wind_Sprints", name: "Wind Sprints" },
		{ slug: "Barbell_Deadlift", name: "Barbell Deadlift" },
		{ slug: "Barbell_Shrug", name: "Barbell Shrug" },
		{ slug: "Bicycling", name: "Bicycling" },
		{ slug: "Plank", name: "Plank" },
		{ slug: "Fixed", name: "Fixed" },
	];
	const video = (title) => ({ youtubeId: "x", title, channel: "c" });

	it("lists videos whose title shares no word with the exercise", () => {
		const videos = {
			Wind_Sprints: video("Hanging Knee Raises 💪"),
			Barbell_Deadlift: video("How To Deadlift With Perfect Technique"),
			Barbell_Shrug: video("Build Bigger Traps With This Barbell Shrug Tip"),
			Bicycling: video("Bicycle Crunches #abs"),
			Plank: null,
			Fixed: video("Totally unrelated"),
		};
		const overrides = { Fixed: null };
		expect(doubtfulMatches({ exercises, videos, overrides })).toEqual([
			{ slug: "Bicycling", name: "Bicycling", title: "Bicycle Crunches #abs" },
			{ slug: "Wind_Sprints", name: "Wind Sprints", title: "Hanging Knee Raises 💪" },
		]);
	});

	it("doesn't count words like barbell or exercise as a match", () => {
		const videos = { Barbell_Shrug: video("Barbell exercise for beginners") };
		expect(doubtfulMatches({ exercises, videos, overrides: {} })).toEqual([
			{ slug: "Barbell_Shrug", name: "Barbell Shrug", title: "Barbell exercise for beginners" },
		]);
	});
});
