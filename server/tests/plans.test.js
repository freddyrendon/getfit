import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import request from "supertest";
import mongoose from "mongoose";

import { createApp } from "../app.js";
import Exercise from "../models/Exercise.js";
import Plan from "../models/Plan.js";
import { seedExercises } from "../scripts/seed-exercises.js";
import { startTestDb, clearTestDb, stopTestDb } from "./helpers/db.js";

const app = createApp({ jwtSecret: "test-secret", clientOrigin: "http://localhost:5173", authRateLimit: 1000 });

const exercise = (id, category = "strength", images = [`${id}/0.jpg`]) => ({
	id,
	name: id.replaceAll("_", " "),
	level: "beginner",
	category,
	primaryMuscles: ["chest"],
	instructions: ["Do it."],
	images,
});
const LIBRARY = [exercise("Bench_Press"), exercise("Squat"), exercise("Rowing", "cardio"), exercise("Plank", "strength", [])];

async function signUp(username) {
	const res = await request(app)
		.post("/api/auth/register")
		.send({ username, email: `${username}@example.com`, password: "supersecret1" });
	return res.headers["set-cookie"].find((c) => c.startsWith("token=")).split(";")[0];
}

const item = (over = {}) => ({ exercise: "Bench_Press", sets: 3, reps: 10, weight: 135, restSec: 90, notes: "", ...over });
const planBody = (over = {}) => ({ title: "Push day", description: "Chest focus", items: [item(), item({ exercise: "Rowing", reps: undefined, durationSec: 600, weight: 0 })], ...over });

describe("plans API", () => {
	let freddy, other;
	const as = (cookie) => ({
		get: (url) => request(app).get(url).set("Cookie", cookie),
		post: (url, body) => request(app).post(url).set("Cookie", cookie).send(body),
		put: (url, body) => request(app).put(url).set("Cookie", cookie).send(body),
		del: (url) => request(app).delete(url).set("Cookie", cookie),
	});

	beforeAll(startTestDb);
	afterAll(stopTestDb);
	beforeEach(async () => {
		await clearTestDb();
		await seedExercises(LIBRARY);
		freddy = as(await signUp("freddy"));
		other = as(await signUp("other"));
	});

	it("requires login", async () => {
		expect((await request(app).get("/api/plans")).status).toBe(401);
		expect((await request(app).post("/api/plans").send(planBody())).status).toBe(401);
	});

	it("creates a plan and returns it with exercise details", async () => {
		const res = await freddy.post("/api/plans", planBody());
		expect(res.status).toBe(201);
		expect(res.body).toMatchObject({
			title: "Push day",
			description: "Chest focus",
			isPublic: false,
			isOwner: true,
			owner: { username: "freddy" },
			copiedFrom: null,
		});
		expect(res.body.id).toBeTruthy();
		expect(res.body.items).toHaveLength(2);
		expect(res.body.items[0]).toMatchObject({ sets: 3, reps: 10, weight: 135, restSec: 90 });
		expect(res.body.items[0].exercise).toEqual({
			slug: "Bench_Press",
			name: "Bench Press",
			image: expect.stringContaining("Bench_Press/0.jpg"),
			primaryMuscles: ["chest"],
			category: "strength",
		});
		expect(res.body.items[1]).toMatchObject({ durationSec: 600, weight: 0 });
		expect(res.body.items[1]).not.toHaveProperty("reps");
	});

	it("fills in defaults for weight, rest and notes", async () => {
		const res = await freddy.post("/api/plans", { title: "Legs", items: [{ exercise: "Squat", sets: 5, reps: 5 }] });
		expect(res.body.items[0]).toMatchObject({ weight: 0, restSec: 90, notes: "" });
		expect(res.body.description).toBe("");
	});

	it("allows a plan with no exercises yet", async () => {
		expect((await freddy.post("/api/plans", { title: "Empty" })).status).toBe(201);
	});

	it("lists only my plans, newest first, with counts and up to 3 images", async () => {
		await freddy.post("/api/plans", planBody({ title: "Older" }));
		await new Promise((r) => setTimeout(r, 10));
		await freddy.post("/api/plans", planBody({ title: "Newer", items: [item(), item({ exercise: "Squat" }), item({ exercise: "Plank" }), item()] }));
		await other.post("/api/plans", planBody({ title: "Not mine" }));
		const res = await freddy.get("/api/plans");
		expect(res.status).toBe(200);
		expect(res.body.plans.map((p) => p.title)).toEqual(["Newer", "Older"]);
		expect(res.body.plans[0]).toMatchObject({ itemCount: 4, isPublic: false });
		expect(res.body.plans[0].images).toHaveLength(2);
		expect(res.body.plans[0]).not.toHaveProperty("items");
	});

	it("updates a plan and moves it to the top of the list", async () => {
		const a = (await freddy.post("/api/plans", planBody({ title: "A" }))).body;
		await freddy.post("/api/plans", planBody({ title: "B" }));
		const res = await freddy.put(`/api/plans/${a.id}`, { title: "A2", description: "", items: [item({ sets: 5 })] });
		expect(res.status).toBe(200);
		expect(res.body).toMatchObject({ title: "A2", items: [{ sets: 5 }] });
		expect((await freddy.get("/api/plans")).body.plans[0].title).toBe("A2");
	});

	it("deletes a plan", async () => {
		const { id } = (await freddy.post("/api/plans", planBody())).body;
		expect((await freddy.del(`/api/plans/${id}`)).status).toBe(204);
		expect((await freddy.get(`/api/plans/${id}`)).status).toBe(404);
	});

	it("duplicates a plan as a private copy", async () => {
		const original = (await freddy.post("/api/plans", planBody())).body;
		const res = await freddy.post(`/api/plans/${original.id}/duplicate`);
		expect(res.status).toBe(201);
		expect(res.body).toMatchObject({ title: "Copy of Push day", copiedFrom: original.id, isPublic: false, isOwner: true });
		expect(res.body.id).not.toBe(original.id);
		expect(res.body.items).toHaveLength(2);
	});

	it("keeps a copied title within 80 characters", async () => {
		const original = (await freddy.post("/api/plans", planBody({ title: "x".repeat(80) }))).body;
		const res = await freddy.post(`/api/plans/${original.id}/duplicate`);
		expect(res.body.title).toHaveLength(80);
		expect(res.body.title.startsWith("Copy of ")).toBe(true);
	});

	it("hides another user's private plan completely", async () => {
		const plan = (await freddy.post("/api/plans", planBody())).body;
		const url = `/api/plans/${plan.id}`;
		for (const res of [
			await other.get(url),
			await other.put(url, planBody({ title: "Hacked" })),
			await other.del(url),
			await other.post(`${url}/duplicate`),
		]) {
			expect(res.status).toBe(404);
			expect(res.body).toEqual({ error: "Not found" });
		}
		const after = await freddy.get(url);
		expect(after.body.title).toBe("Push day");
		expect(await Plan.countDocuments()).toBe(1);
	});

	it("lets others read and copy a public plan but not change it", async () => {
		const plan = (await freddy.post("/api/plans", planBody())).body;
		await Plan.updateOne({ _id: plan.id }, { isPublic: true });
		const url = `/api/plans/${plan.id}`;
		const read = await other.get(url);
		expect(read.status).toBe(200);
		expect(read.body).toMatchObject({ isOwner: false, owner: { username: "freddy" } });
		expect((await request(app).get(url)).status).toBe(200);
		expect((await other.post(`${url}/duplicate`)).body).toMatchObject({ isOwner: true, owner: { username: "other" } });
		expect((await other.put(url, planBody({ title: "Hacked" }))).status).toBe(404);
		expect((await other.del(url)).status).toBe(404);
	});

	it("treats a malformed or unknown id as not found", async () => {
		expect((await freddy.get("/api/plans/not-an-id")).status).toBe(404);
		expect((await freddy.get(`/api/plans/${new mongoose.Types.ObjectId()}`)).status).toBe(404);
		expect((await freddy.put("/api/plans/not-an-id", planBody())).status).toBe(404);
	});

	it("still loads a plan whose exercise left the library", async () => {
		const { id } = (await freddy.post("/api/plans", planBody())).body;
		await Exercise.deleteOne({ slug: "Bench_Press" });
		const res = await freddy.get(`/api/plans/${id}`);
		expect(res.status).toBe(200);
		expect(res.body.items[0]).toMatchObject({ exercise: null, slug: "Bench_Press", sets: 3 });
	});

	it("rejects an unknown exercise, naming the item", async () => {
		const res = await freddy.post("/api/plans", planBody({ items: [item(), item({ exercise: "Flying_Kick" })] }));
		expect(res.status).toBe(400);
		expect(res.body.errors).toEqual({ "items.1.exercise": "Unknown exercise" });
	});

	it.each([
		[{ title: "  " }, "title", "Give the plan a name"],
		[{ title: "x".repeat(81) }, "title", "Name must be 80 characters or fewer"],
		[{ description: "x".repeat(501) }, "description", "Description must be 500 characters or fewer"],
		[{ items: [item({ sets: 0 })] }, "items.0.sets", "Sets must be 1-20"],
		[{ items: [item({ sets: 2.5 })] }, "items.0.sets", "Sets must be 1-20"],
		[{ items: [item({ reps: 1000 })] }, "items.0.reps", "Reps must be 1-100"],
		[{ items: [item({ reps: undefined, durationSec: 2 })] }, "items.0.durationSec", "Time must be 5-3600 seconds"],
		[{ items: [item({ durationSec: 60 })] }, "items.0", "Choose reps or time, not both"],
		[{ items: [item({ reps: undefined })] }, "items.0", "Set reps or time"],
		[{ items: [item({ weight: -5 })] }, "items.0.weight", "Weight must be 0-2000 lb"],
		[{ items: [item({ weight: "heavy" })] }, "items.0.weight", "Weight must be 0-2000 lb"],
		[{ items: [item({ weight: 2.25 })] }, "items.0.weight", "Weight must be in steps of 0.5 lb"],
		[{ items: [item({ restSec: 900 })] }, "items.0.restSec", "Rest must be 0-600 seconds"],
		[{ items: [item({ notes: "x".repeat(201) })] }, "items.0.notes", "Notes must be 200 characters or fewer"],
		[{ items: Array.from({ length: 41 }, () => item()) }, "items", "A plan can have up to 40 exercises"],
	])("rejects %j", async (over, field, message) => {
		const res = await freddy.post("/api/plans", planBody(over));
		expect(res.status).toBe(400);
		expect(res.body.errors[field]).toBe(message);
	});

	it("ignores fields the client may not set", async () => {
		const res = await freddy.post("/api/plans", planBody({ owner: new mongoose.Types.ObjectId(), isPublic: true, copiedFrom: "x" }));
		expect(res.status).toBe(201);
		expect(res.body).toMatchObject({ isOwner: true, isPublic: false, copiedFrom: null });
	});
});
