import "@testing-library/jest-dom/vitest";
import { afterAll, afterEach, beforeAll } from "vitest";
import { cleanup } from "@testing-library/react";

import { server } from "./server.js";

// Browsers resolve "/api/..." against the page; Node's Request needs a full URL.
const NativeRequest = globalThis.Request;
globalThis.Request = class extends NativeRequest {
	constructor(input, init) {
		super(typeof input === "string" && input.startsWith("/") ? new URL(input, window.location.origin).href : input, init);
	}
};

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
	sessionStorage.clear();
	cleanup();
	server.resetHandlers();
	server.events.removeAllListeners();
});
afterAll(() => server.close());
