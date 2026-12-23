import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import mongoose from "mongoose";

import { loadEnv } from "./config/env.js";
import { createApp } from "./app.js";

const env = loadEnv();
await mongoose.connect(env.mongodbUri);
console.log("Connected to MongoDB");

const app = createApp({
	jwtSecret: env.jwtSecret,
	clientOrigin: env.clientOrigin,
	secureCookies: env.nodeEnv === "production",
});
if (env.nodeEnv === "production") app.set("trust proxy", 1);

if (env.nodeEnv === "production") {
	const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../frontend/dist");
	app.use(express.static(dist));
	app.get("/{*splat}", (req, res) => res.sendFile(path.join(dist, "index.html")));
}

app.listen(env.port, () => console.log(`Server running on port ${env.port}`));
