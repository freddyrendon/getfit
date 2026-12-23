import { describe, it, expect } from "vitest";
import { loadEnv } from "../config/env.js";

describe("loadEnv", () => {
	it("throws when MONGODB_URI is missing", () => {
		expect(() => loadEnv({ JWT_SECRET: "x" })).toThrow(/MONGODB_URI/);
	});

	it("throws when JWT_SECRET is missing", () => {
		expect(() => loadEnv({ MONGODB_URI: "m" })).toThrow(/JWT_SECRET/);
	});

	it("applies defaults for PORT and CLIENT_ORIGIN", () => {
		expect(loadEnv({ MONGODB_URI: "m", JWT_SECRET: "s" })).toMatchObject({
			mongodbUri: "m",
			jwtSecret: "s",
			port: 5000,
			clientOrigin: "http://localhost:5173",
		});
	});

	it("parses PORT as a number", () => {
		expect(loadEnv({ MONGODB_URI: "m", JWT_SECRET: "s", PORT: "8080" }).port).toBe(8080);
	});

	it("refuses the example or a short JWT secret in production", () => {
		const base = { MONGODB_URI: "m", NODE_ENV: "production" };
		expect(() => loadEnv({ ...base, JWT_SECRET: "change-me-to-a-long-random-string" })).toThrow(/JWT_SECRET/);
		expect(() => loadEnv({ ...base, JWT_SECRET: "short" })).toThrow(/JWT_SECRET/);
		expect(loadEnv({ ...base, JWT_SECRET: "a".repeat(32) }).jwtSecret).toHaveLength(32);
	});
});
