import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import { createApp } from "../app.js";
import Like from "../models/Likes.js";
import Tweet from "../models/Tweets.js";
import { startTestDb, clearTestDb, stopTestDb } from "./helpers/db.js";

// Routes kept from the 2022 app until later phases replace them.
const app = createApp({ jwtSecret: "test-secret", clientOrigin: "http://localhost:5173" });
const id = () => new mongoose.Types.ObjectId().toString();

describe("legacy routes", () => {
	beforeAll(startTestDb);
	afterEach(clearTestDb);
	afterAll(stopTestDb);

	it("GET /api/likes/:regimen_id returns that regimen's likes", async () => {
		const regimen = id();
		await Like.create([{ user_id: id(), regimen_id: regimen }, { user_id: id(), regimen_id: id() }]);
		const res = await request(app).get(`/api/likes/${regimen}`);
		expect(res.status).toBe(200);
		expect(res.body).toHaveLength(1);
	});

	it("PATCH /api/tweets/:id updates the comment text", async () => {
		const tweet = await Tweet.create({
			user_id: id(),
			commentCreatorName: "freddy",
			regimen_id: id(),
			regimenTitle: "Leg day",
			regimenCreator_id: id(),
			regimenCreatorName: "freddy",
			text: "old comment",
		});
		const res = await request(app)
			.patch(`/api/tweets/${tweet.id}`)
			.send({ ...tweet.toObject(), _id: undefined, text: "updated comment" });
		expect(res.status).toBe(200);
		expect((await Tweet.findById(tweet.id)).text).toBe("updated comment");
	});
});
