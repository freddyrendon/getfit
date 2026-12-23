import mongoose from "mongoose";
import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";

import User from "../models/User.js";
import { requireAuth, TOKEN_COOKIE, optionalAuth } from "../middleware/auth.js";
import { registerSchema, loginSchema } from "../validation/auth.js";
import { fieldErrors } from "../validation/errors.js";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export function authRouter({ jwtSecret, authRateLimit, secureCookies }) {
	const router = Router();
	const limiter = rateLimit({
		windowMs: 15 * 60 * 1000,
		limit: authRateLimit,
		standardHeaders: true,
		legacyHeaders: false,
		message: { error: "Too many attempts, try again later" },
	});

	const cookieOptions = { httpOnly: true, sameSite: "lax", secure: secureCookies, path: "/" };

	function signIn(res, user) {
		const token = jwt.sign({ id: user.id, username: user.username }, jwtSecret, { expiresIn: "7d" });
		res.cookie(TOKEN_COOKIE, token, { ...cookieOptions, maxAge: WEEK_MS });
	}

	router.post("/register", limiter, async (req, res) => {
		const parsed = registerSchema.safeParse(req.body ?? {});
		if (!parsed.success) return res.status(400).json({ errors: fieldErrors(parsed.error) });
		const { username, email, password } = parsed.data;

		const errors = {};
		if (await User.exists({ email })) errors.email = "Email is already registered";
		if (await User.exists({ usernameLower: username.toLowerCase() })) errors.username = "Username is taken";
		if (Object.keys(errors).length) return res.status(409).json({ errors });

		let user;
		try {
			user = await User.create({ username, email, passwordHash: await bcrypt.hash(password, 10) });
		} catch (err) {
			// Two sign-ups racing for the same email/username.
			if (err.code === 11000) {
				const field = Object.keys(err.keyPattern ?? {})[0] === "email" ? "email" : "username";
				const message = field === "email" ? "Email is already registered" : "Username is taken";
				return res.status(409).json({ errors: { [field]: message } });
			}
			throw err;
		}
		signIn(res, user);
		res.status(201).json({ user });
	});

	router.post("/login", limiter, async (req, res) => {
		const parsed = loginSchema.safeParse(req.body ?? {});
		if (!parsed.success) return res.status(400).json({ errors: fieldErrors(parsed.error) });
		const { email, password } = parsed.data;

		const user = await User.findOne({ email });
		const ok = user && (await bcrypt.compare(password, user.passwordHash));
		if (!ok) return res.status(401).json({ error: "Invalid email or password" });

		signIn(res, user);
		res.json({ user });
	});

	router.post("/logout", (req, res) => {
		res.clearCookie(TOKEN_COOKIE, cookieOptions);
		res.status(204).end();
	});

	router.get("/me", requireAuth(jwtSecret), async (req, res) => {
		const user = await User.findById(req.user.id);
		if (!user) return res.status(401).json({ error: "Not logged in" });
		res.json({ user });
	});

	// Like /me, but logged out is a normal answer (200 { user: null }), so the
	// frontend can check on every page load without a 401 in the browser console.
	router.get("/session", optionalAuth(jwtSecret), async (req, res) => {
		const id = req.user?.id;
		const user = id && mongoose.isValidObjectId(id) ? await User.findById(id) : null;
		res.json({ user: user ?? null });
	});

	return router;
}
