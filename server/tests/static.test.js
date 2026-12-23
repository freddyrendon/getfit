import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { parse } from "yaml";

import { createApp } from "../app.js";

// The production app also serves the built website (frontend/dist).
describe("serving the built website", () => {
	let dist;
	let app;

	beforeAll(() => {
		dist = mkdtempSync(path.join(tmpdir(), "getfit-dist-"));
		mkdirSync(path.join(dist, "assets"));
		writeFileSync(path.join(dist, "index.html"), "<!doctype html><title>GetFit</title>");
		writeFileSync(path.join(dist, "assets", "index-abc123.js"), "console.log(1)");
		app = createApp({ jwtSecret: "test-secret", clientOrigin: "http://localhost:5173", staticDir: dist });
	});
	afterAll(() => rmSync(dist, { recursive: true, force: true }));

	it("serves the app page at / without long caching", async () => {
		const res = await request(app).get("/");
		expect(res.status).toBe(200);
		expect(res.text).toContain("<title>GetFit</title>");
		expect(res.headers["cache-control"]).toBe("no-cache");
	});

	it("serves the app page for deep links like /plans/123", async () => {
		const res = await request(app).get("/plans/123");
		expect(res.status).toBe(200);
		expect(res.text).toContain("<title>GetFit</title>");
	});

	it("caches built assets for a year", async () => {
		const res = await request(app).get("/assets/index-abc123.js");
		expect(res.status).toBe(200);
		expect(res.headers["cache-control"]).toBe("public, max-age=31536000, immutable");
	});

	it("404s a missing asset instead of sending the page (old tabs after a deploy)", async () => {
		const res = await request(app).get("/assets/index-old999.js");
		expect(res.status).toBe(404);
		expect(res.text).not.toContain("<title>GetFit</title>");
	});

	it("still answers unknown API routes with JSON 404", async () => {
		const res = await request(app).get("/api/nope");
		expect(res.status).toBe(404);
		expect(res.body).toEqual({ error: "Not found" });
	});

	it("serves nothing extra when no staticDir is given (development)", async () => {
		const dev = createApp({ jwtSecret: "test-secret", clientOrigin: "http://localhost:5173" });
		expect((await request(dev).get("/plans/123")).status).toBe(404);
	});
});

describe("render.yaml", () => {
	const blueprint = parse(readFileSync(new URL("../../render.yaml", import.meta.url), "utf8"));
	const web = blueprint.services[0];
	const env = Object.fromEntries(web.envVars.map((v) => [v.key, v]));

	it("builds the website with its dev tools even though NODE_ENV is production", () => {
		expect(web.buildCommand).toContain("--include=dev --prefix frontend");
		expect(web.buildCommand).toContain("npm run build --prefix frontend");
	});

	it("loads exercises and videos before starting, and checks health", () => {
		expect(web.startCommand).toMatch(/seed-exercises\.js && node server\/index\.js$/);
		expect(web.healthCheckPath).toBe("/api/health");
	});

	it("keeps secrets out of the file", () => {
		expect(env.JWT_SECRET).toEqual({ key: "JWT_SECRET", generateValue: true });
		expect(env.MONGODB_URI).toEqual({ key: "MONGODB_URI", sync: false });
		expect(env.NODE_ENV.value).toBe("production");
	});
});
