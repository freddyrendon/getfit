import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";

import { notFound, errorHandler } from "./middleware/errors.js";
import { authRouter } from "./routes/auth.js";
import exercises from "./routes/exercises.js";
import { plansRouter } from "./routes/plans.js";

export function createApp({ jwtSecret, clientOrigin, authRateLimit = 10, secureCookies = false }) {
	const app = express();

	app.use(cors({ origin: clientOrigin, credentials: true }));
	app.use(express.json());
	app.use(cookieParser());

	app.get("/api/health", (req, res) => res.json({ ok: true }));

	app.use("/api/auth", authRouter({ jwtSecret, authRateLimit, secureCookies }));
	app.use("/api/exercises", exercises);
	app.use("/api/plans", plansRouter({ jwtSecret }));

	app.use("/api", notFound);
	app.use(errorHandler);
	return app;
}
