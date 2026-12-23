import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";

import { notFound, errorHandler } from "./middleware/errors.js";
import users from "./routes/users.js";
import exercises from "./routes/exercises.js";

// eslint-disable-next-line no-unused-vars -- jwtSecret and authRateLimit are used by the auth routes (next PR)
export function createApp({ jwtSecret, clientOrigin, authRateLimit = 10 }) {
	const app = express();

	app.use(cors({ origin: clientOrigin, credentials: true }));
	app.use(express.json());
	app.use(cookieParser());

	app.get("/api/health", (req, res) => res.json({ ok: true }));

	app.use("/api/users", users);
	app.use("/api/exercises", exercises);

	app.use("/api", notFound);
	app.use(errorHandler);
	return app;
}
