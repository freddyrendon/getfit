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
});
