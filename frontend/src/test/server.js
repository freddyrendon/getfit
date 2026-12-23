import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import { exerciseDetails, filterFixtures, listPage, planDetail, planListItem } from "./fixtures.js";

// Default API: logged out, three exercises, one plan. Tests override per case with server.use(...).
export const defaultHandlers = [
	http.get("/api/auth/session", () => HttpResponse.json({ user: null })),
	http.get("/api/exercises/filters", () => HttpResponse.json(filterFixtures)),
	http.get("/api/exercises", () => HttpResponse.json(listPage())),
	http.get("/api/exercises/:slug", ({ params }) => {
		const exercise = exerciseDetails.find((e) => e.slug === params.slug);
		return exercise ? HttpResponse.json(exercise) : HttpResponse.json({ error: "Not found" }, { status: 404 });
	}),
	http.get("/api/plans", () => HttpResponse.json({ plans: [planListItem()] })),
	http.get("/api/plans/:id", ({ params }) =>
		params.id === planDetail.id ? HttpResponse.json(planDetail) : HttpResponse.json({ error: "Not found" }, { status: 404 }),
	),
];

export const server = setupServer(...defaultHandlers);

// Records every request whose path starts with `path`, for asserting query params.
export function captureRequests(path) {
	const urls = [];
	server.events.on("request:start", ({ request }) => {
		const url = new URL(request.url);
		if (url.pathname === path) urls.push(url);
	});
	return urls;
}
