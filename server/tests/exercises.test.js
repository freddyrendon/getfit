import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { readFile } from "node:fs/promises";
import { createApp } from "../app.js";
import { seedExercises } from "../scripts/seed-exercises.js";
import { startTestDb, stopTestDb } from "./helpers/db.js";

const raw = JSON.parse(await readFile(new URL("../data/exercises.json", import.meta.url)));
const app = createApp({ jwtSecret: "test-secret", clientOrigin: "http://localhost:5173" });
const list = (query = "") => request(app).get(`/api/exercises${query}`);

describe("exercise API", () => {
	beforeAll(async () => {
		await startTestDb();
		await seedExercises(raw);
	});
	afterAll(stopTestDb);

	it("lists the first page sorted by name", async () => {
		const res = await list();
		expect(res.status).toBe(200);
		expect(res.body).toMatchObject({ page: 1, limit: 24, total: 897, totalPages: 38 });
		expect(res.body.items).toHaveLength(24);
		const names = res.body.items.map((e) => e.name);
		expect(names).toEqual([...names].sort());
		expect(res.body.items[0]).toEqual(
			expect.objectContaining({ slug: expect.any(String), images: expect.any(Array), level: expect.any(String) }),
		);
	});

	it("filters by primary muscle", async () => {
		const res = await list("?muscle=biceps&limit=100");
		const expected = raw.filter((r) => r.primaryMuscles.includes("biceps")).length;
		expect(res.body.total).toBe(expected);
		for (const e of res.body.items) expect(e.primaryMuscles).toContain("biceps");
	});

	it("combines muscle, equipment and level filters", async () => {
		const res = await list("?muscle=biceps&equipment=dumbbell&level=beginner");
		expect(res.body.total).toBeGreaterThan(0);
		for (const e of res.body.items) {
			expect(e.primaryMuscles).toContain("biceps");
			expect(e.equipment).toBe("dumbbell");
			expect(e.level).toBe("beginner");
		}
	});

	it("rejects a filter value that doesn't exist", async () => {
		const res = await list("?muscle=wings");
		expect(res.status).toBe(400);
		expect(res.body.errors.muscle).toBeTruthy();
	});

	it("searches names case-insensitively", async () => {
		const res = await list("?q=CURL&limit=100");
		expect(res.body.total).toBe(raw.filter((r) => /curl/i.test(r.name)).length);
		for (const e of res.body.items) expect(e.name).toMatch(/curl/i);
	});

	it.each(["(", "[", "*"])("treats regex characters in search literally: %s", async (q) => {
		const res = await list(`?q=${encodeURIComponent(q)}`);
		expect(res.status).toBe(200);
	});

	it("does not treat .* as match-everything", async () => {
		const res = await list(`?q=${encodeURIComponent(".*")}`);
		expect(res.status).toBe(200);
		expect(res.body.total).toBe(0);
	});

	it.each([
		["page=0", "page"],
		["page=abc", "page"],
		["limit=0", "limit"],
		["limit=1000", "limit"],
	])("rejects %s", async (query, field) => {
		const res = await list(`?${query}`);
		expect(res.status).toBe(400);
		expect(res.body.errors[field]).toBeTruthy();
	});

	it("returns an empty page past the end", async () => {
		const res = await list("?page=999");
		expect(res.status).toBe(200);
		expect(res.body.items).toEqual([]);
		expect(res.body.total).toBe(897);
	});

	it("lists the available filter values", async () => {
		const res = await request(app).get("/api/exercises/filters");
		expect(res.status).toBe(200);
		expect(res.body.muscles).toHaveLength(17);
		expect(res.body.levels).toEqual(["beginner", "expert", "intermediate"]);
		expect(res.body.categories).toHaveLength(7);
		expect(res.body.equipment).toContain("dumbbell");
	});

	it("returns one exercise with instructions", async () => {
		const res = await request(app).get(`/api/exercises/${raw[0].id}`);
		expect(res.status).toBe(200);
		expect(res.body.name).toBe(raw[0].name);
		expect(res.body.instructions.length).toBeGreaterThan(0);
	});

	it("404s for an unknown exercise", async () => {
		const res = await request(app).get("/api/exercises/does-not-exist");
		expect(res.status).toBe(404);
		expect(res.body).toEqual({ error: "Not found" });
	});

	it("treats empty filter and search params as not set", async () => {
		const res = await request(app).get("/api/exercises?muscle=&equipment=&level=&category=&q=");
		expect(res.status).toBe(200);
		expect(res.body.total).toBe(897);
	});
});
