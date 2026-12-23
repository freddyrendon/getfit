import path from "node:path";
import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";

import { notFound, errorHandler } from "./middleware/errors.js";
import { authRouter } from "./routes/auth.js";
import exercises from "./routes/exercises.js";
import { plansRouter } from "./routes/plans.js";

// staticDir: the built website (frontend/dist), served in production.
export function createApp({ jwtSecret, clientOrigin, authRateLimit = 10, secureCookies = false, staticDir }) {
	const app = express();

	app.use(cors({ origin: clientOrigin, credentials: true }));
	app.use(express.json());
	app.use(cookieParser());

	app.get("/api/health", (req, res) => res.json({ ok: true }));

	app.use("/api/auth", authRouter({ jwtSecret, authRateLimit, secureCookies }));
	app.use("/api/exercises", exercises);
	app.use("/api/plans", plansRouter({ jwtSecret }));

	app.use("/api", notFound);

	if (staticDir) {
		// Built files have a content hash in their names, so they can be cached for good.
		// A missing one is a 404, never the page: an old tab after a deploy must not get HTML as JS.
		app.use("/assets", express.static(path.join(staticDir, "assets"), { immutable: true, maxAge: "1y", fallthrough: false }));
		app.use(express.static(staticDir, { index: false }));
		// Every other GET is a page of the app; always check for a newer version of it.
		app.get("/{*splat}", (req, res) => {
			res.set("Cache-Control", "no-cache");
			res.sendFile(path.join(staticDir, "index.html"));
		});
	}

	app.use(errorHandler);
	return app;
}
