import { describe, it, expect } from "vitest";
import request from "supertest";
import express from "express";
import { createApp } from "../app.js";
import { errorHandler } from "../middleware/errors.js";

const app = createApp({ jwtSecret: "test-secret", clientOrigin: "http://localhost:5173" });

describe("app basics", () => {
	it("GET /api/health returns ok", async () => {
		const res = await request(app).get("/api/health");
		expect(res.status).toBe(200);
		expect(res.body).toEqual({ ok: true });
	});

	it("unknown /api route returns JSON 404", async () => {
		const res = await request(app).get("/api/nope");
		expect(res.status).toBe(404);
		expect(res.body).toEqual({ error: "Not found" });
	});

	it("unexpected errors return 500 without a stack trace", async () => {
		const failing = express();
		failing.get("/fail", () => {
			throw new Error("database exploded");
		});
		failing.use(errorHandler);
		const res = await request(failing).get("/fail");
		expect(res.status).toBe(500);
		expect(res.body).toEqual({ error: "Something went wrong" });
	});

	it("malformed JSON is a 400, not a server error", async () => {
		const res = await request(app).post("/api/health").set("Content-Type", "application/json").send('{"oops":');
		expect(res.status).toBe(400);
		expect(res.body).toEqual({ error: "Bad request" });
	});

	it("an oversized body is a 413", async () => {
		const res = await request(app)
			.post("/api/health")
			.set("Content-Type", "application/json")
			.send(JSON.stringify({ big: "x".repeat(200_000) }));
		expect(res.status).toBe(413);
		expect(res.body).toEqual({ error: "Request too large" });
	});

	it("a malformed URL is a 400", async () => {
		const res = await request(app).get("/api/exercises/%E0%A4%A");
		expect(res.status).toBe(400);
		expect(res.body).toEqual({ error: "Bad request" });
	});

	it("old 2022 routes are no longer mounted", async () => {
		for (const path of ["/api/regimens", "/api/likes", "/api/tweets"]) {
			const res = await request(app).get(path);
			expect(res.status).toBe(404);
		}
	});
});
