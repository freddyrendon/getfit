import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

let server;

export async function startTestDb() {
	server = await MongoMemoryServer.create();
	await mongoose.connect(server.getUri());
}

export async function clearTestDb() {
	const collections = await mongoose.connection.db.collections();
	await Promise.all(collections.map((c) => c.deleteMany({})));
}

export async function stopTestDb() {
	await mongoose.disconnect();
	await server?.stop();
}
