import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";

import { notFound, errorHandler } from "./middleware/errors.js";
import users from "./routes/users.js";
import regimens from "./routes/regimens.js";
import exercises from "./routes/exercises.js";
import tweets from "./routes/tweets.js";
import likes from "./routes/likes.js";

export function createApp({ jwtSecret, clientOrigin, authRateLimit = 10 }) {
	const app = express();
	app.locals.jwtSecret = jwtSecret;
	app.locals.authRateLimit = authRateLimit;

	app.use(cors({ origin: clientOrigin, credentials: true }));
	app.use(express.json());
	app.use(cookieParser());

	app.get("/api/health", (req, res) => res.json({ ok: true }));

	app.use("/api/users", users);
	app.use("/api/regimens", regimens);
	app.use("/api/exercises", exercises);
	app.use("/api/tweets", tweets);
	app.use("/api/likes", likes);

	app.use("/api", notFound);
	app.use(errorHandler);
	return app;
}
