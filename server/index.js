import path from "node:path";
import { fileURLToPath } from "node:url";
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
	staticDir: env.nodeEnv === "production" ? path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../frontend/dist") : undefined,
});
if (env.nodeEnv === "production") app.set("trust proxy", 1);

app.listen(env.port, () => console.log(`Server running on port ${env.port}`));
