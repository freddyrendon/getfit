import { describe, it, expect, beforeAll, afterAll } from "vitest";
import mongoose from "mongoose";
import { startTestDb, clearTestDb, stopTestDb } from "./helpers/db.js";

describe("test database helper", () => {
	beforeAll(startTestDb);
	afterAll(stopTestDb);

	it("connects, and clearTestDb empties every collection", async () => {
		const Thing = mongoose.model("Thing", new mongoose.Schema({ n: Number }));
		await Thing.create([{ n: 1 }, { n: 2 }]);
		expect(await Thing.countDocuments()).toBe(2);
		await clearTestDb();
		expect(await Thing.countDocuments()).toBe(0);
	});
});
