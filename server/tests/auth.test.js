import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import { createApp } from "../app.js";
import User from "../models/User.js";
import { startTestDb, clearTestDb, stopTestDb } from "./helpers/db.js";

const SECRET = "test-secret";
const app = createApp({ jwtSecret: SECRET, clientOrigin: "http://localhost:5173", authRateLimit: 1000 });
const valid = { username: "freddy", email: "freddy@example.com", password: "supersecret1" };

const register = (body = valid, target = app) => request(target).post("/api/auth/register").send(body);
const login = (body, target = app) => request(target).post("/api/auth/login").send(body);
const cookieFrom = (res) => res.headers["set-cookie"].find((c) => c.startsWith("token="));
const me = (cookie) => {
	const req = request(app).get("/api/auth/me");
	return cookie ? req.set("Cookie", cookie) : req;
};

describe("auth", () => {
	beforeAll(startTestDb);
	afterEach(clearTestDb);
	afterAll(stopTestDb);

	describe("register", () => {
		it("creates the user, sets an httpOnly cookie and never returns the password", async () => {
			const res = await register();
			expect(res.status).toBe(201);
			expect(res.body.user).toMatchObject({ username: "freddy", email: "freddy@example.com" });
			expect(res.body.user.id).toBeTruthy();
			expect(JSON.stringify(res.body)).not.toMatch(/password|supersecret1/i);
			expect(cookieFrom(res)).toMatch(/HttpOnly/i);
		});

		it("stores a bcrypt hash, not the password", async () => {
			await register();
			const user = await User.findOne({ email: valid.email });
			expect(user.passwordHash).toMatch(/^\$2/);
			expect(user.passwordHash).not.toBe(valid.password);
		});

		it("rejects a short password", async () => {
			const res = await register({ ...valid, password: "short" });
			expect(res.status).toBe(400);
			expect(res.body.errors.password).toBeTruthy();
		});

		it("rejects a username with spaces", async () => {
			const res = await register({ ...valid, username: "a b" });
			expect(res.status).toBe(400);
			expect(res.body.errors.username).toBeTruthy();
		});

		it("treats emails that differ only in case as the same account", async () => {
			await register({ ...valid, email: "Bob@Example.com" });
			const res = await register({ ...valid, username: "other", email: "bob@example.com" });
			expect(res.status).toBe(409);
			expect(res.body.errors.email).toBe("Email is already registered");
		});

		it("treats usernames that differ only in case as taken", async () => {
			await register({ ...valid, username: "Freddy" });
			const res = await register({ ...valid, username: "freddy", email: "other@example.com" });
			expect(res.status).toBe(409);
			expect(res.body.errors.username).toBe("Username is taken");
		});
	});

	describe("login", () => {
		it("logs in with the email in any case", async () => {
			await register();
			const res = await login({ email: "FREDDY@Example.com", password: valid.password });
			expect(res.status).toBe(200);
			expect(res.body.user.username).toBe("freddy");
			expect(cookieFrom(res)).toBeTruthy();
		});

		it("gives the same error for a wrong password and an unknown email", async () => {
			await register();
			const wrongPassword = await login({ email: valid.email, password: "nope-nope-nope" });
			const unknownEmail = await login({ email: "ghost@example.com", password: valid.password });
			for (const res of [wrongPassword, unknownEmail]) {
				expect(res.status).toBe(401);
				expect(res.body).toEqual({ error: "Invalid email or password" });
			}
		});

		it("rate-limits repeated attempts", async () => {
			const limited = createApp({ jwtSecret: SECRET, clientOrigin: "x", authRateLimit: 3 });
			for (let i = 0; i < 3; i++) await login({ email: "a@b.co", password: "whatever12" }, limited);
			const res = await login({ email: "a@b.co", password: "whatever12" }, limited);
			expect(res.status).toBe(429);
			expect(res.body).toEqual({ error: "Too many attempts, try again later" });
		});
	});

	describe("me and logout", () => {
		it("returns the logged-in user", async () => {
			const cookie = cookieFrom(await register());
			const res = await me(cookie);
			expect(res.status).toBe(200);
			expect(res.body.user.username).toBe("freddy");
		});

		it("returns 401 without a cookie", async () => {
			expect((await me()).status).toBe(401);
		});

		it.each([
			["garbage", () => "token=garbage"],
			["signed with another secret", () => `token=${jwt.sign({ id: "x", username: "x" }, "other-secret")}`],
			["expired", () => `token=${jwt.sign({ id: "x", username: "x" }, SECRET, { expiresIn: -1 })}`],
		])("returns 401 for a %s token", async (_label, makeCookie) => {
			const res = await me(makeCookie());
			expect(res.status).toBe(401);
			expect(res.body).toEqual({ error: "Not logged in" });
		});

		it("logout clears the cookie", async () => {
			const cookie = cookieFrom(await register());
			const res = await request(app).post("/api/auth/logout").set("Cookie", cookie);
			expect(res.status).toBe(204);
			const cleared = cookieFrom(res);
			expect(cleared).toMatch(/^token=;/);
			expect((await me(cleared.split(";")[0])).status).toBe(401);
		});
	});

	it("no longer exposes GET /api/users", async () => {
		await register();
		const res = await request(app).get("/api/users");
		expect(res.status).toBe(404);
	});

	describe("missing fields", () => {
		it("register with an empty body names each missing field", async () => {
			const res = await request(app).post("/api/auth/register").send({});
			expect(res.status).toBe(400);
			expect(res.body.errors).toEqual({
				username: "Username is required",
				email: "Email is required",
				password: "Password is required",
			});
		});

		it("login with an empty body names each missing field", async () => {
			const res = await request(app).post("/api/auth/login").send({});
			expect(res.status).toBe(400);
			expect(res.body.errors.email).toBe("Email is required");
			expect(res.body.errors.password).toBe("Password is required");
		});
	});

	describe("session", () => {
		const session = (cookie) => {
			const req = request(app).get("/api/auth/session");
			return cookie ? req.set("Cookie", cookie) : req;
		};

		it("returns the user when logged in", async () => {
			const res = await session(cookieFrom(await register()));
			expect(res.status).toBe(200);
			expect(res.body.user.username).toBe("freddy");
		});

		it.each([
			["no cookie", () => undefined],
			["a garbage token", () => "token=garbage"],
			["a token with a malformed id", () => `token=${jwt.sign({ id: "x", username: "x" }, SECRET)}`],
			["a deleted user", () => `token=${jwt.sign({ id: "6b2b178d13d82d2a0c5b9980", username: "x" }, SECRET)}`],
		])("returns 200 with user null for %s (no error in the browser console)", async (_label, makeCookie) => {
			const res = await session(makeCookie());
			expect(res.status).toBe(200);
			expect(res.body).toEqual({ user: null });
		});
	});
});
