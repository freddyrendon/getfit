import { describe, it, expect } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";

import App from "../App.jsx";
import { renderWithProviders, currentLocation } from "../test/render.jsx";
import { server } from "../test/server.js";
import { planDetail, userFixture } from "../test/fixtures.js";

const loggedIn = () => server.use(http.get("/api/auth/session", () => HttpResponse.json({ user: userFixture })));
const URL_ = `/plans/${planDetail.id}`;

describe("plan page", () => {
	it("shows each exercise with its targets", async () => {
		loggedIn();
		renderWithProviders(<App />, { route: URL_ });
		expect(await screen.findByRole("heading", { level: 1, name: "Push day" })).toBeInTheDocument();
		const rows = within(screen.getByRole("list", { name: "Exercises" })).getAllByRole("listitem");
		expect(rows).toHaveLength(4);
		expect(rows[0]).toHaveTextContent("Barbell Bench Press - Medium Grip");
		expect(rows[0]).toHaveTextContent("3 × 10 · 135 lb · rest 90s");
		expect(rows[0]).toHaveTextContent("Pause at the bottom");
		expect(within(rows[0]).getByRole("link", { name: "Barbell Bench Press - Medium Grip" })).toHaveAttribute(
			"href",
			"/exercises/Barbell_Bench_Press_-_Medium_Grip",
		);
		expect(rows[2]).toHaveTextContent("1 × 10:00 · rest 60s");
		expect(rows[3]).toHaveTextContent("Exercise no longer available");
		expect(document.title).toBe("Push day · GetFit");
	});

	it("deletes only after a second tap", async () => {
		loggedIn();
		let deleted = false;
		server.use(http.delete(`/api/plans/${planDetail.id}`, () => ((deleted = true), new HttpResponse(null, { status: 204 }))));
		const { user } = renderWithProviders(<App />, { route: URL_ });
		await user.click(await screen.findByRole("button", { name: "Delete" }));
		expect(deleted).toBe(false);
		await user.click(screen.getByRole("button", { name: "Tap again to delete" }));
		await waitFor(() => expect(currentLocation()).toBe("/plans"));
		expect(deleted).toBe(true);
	});

	it("doesn't ask for the plan again after deleting it", async () => {
		loggedIn();
		const calls = [];
		server.events.on("request:start", ({ request }) => calls.push(`${request.method} ${new URL(request.url).pathname}`));
		server.use(http.delete(`/api/plans/${planDetail.id}`, () => new HttpResponse(null, { status: 204 })));
		const { user } = renderWithProviders(<App />, { route: URL_ });
		await user.click(await screen.findByRole("button", { name: "Delete" }));
		await user.click(screen.getByRole("button", { name: "Tap again to delete" }));
		await waitFor(() => expect(currentLocation()).toBe("/plans"));
		await screen.findByRole("heading", { level: 1, name: "My plans" });
		const after = calls.slice(calls.indexOf(`DELETE /api/plans/${planDetail.id}`) + 1);
		expect(after).not.toContain(`GET /api/plans/${planDetail.id}`);
	});

	it("duplicates and opens the copy", async () => {
		loggedIn();
		const copy = { ...planDetail, id: "6b2b178d13d82d2a0c5b0002", title: "Copy of Push day" };
		server.use(
			http.post(`/api/plans/${planDetail.id}/duplicate`, () => HttpResponse.json(copy, { status: 201 })),
			http.get(`/api/plans/${copy.id}`, () => HttpResponse.json(copy)),
		);
		const { user } = renderWithProviders(<App />, { route: URL_ });
		await user.click(await screen.findByRole("button", { name: "Duplicate" }));
		await waitFor(() => expect(currentLocation()).toBe(`/plans/${copy.id}`));
		expect(await screen.findByRole("heading", { level: 1, name: "Copy of Push day" })).toBeInTheDocument();
	});

	it("links to the editor", async () => {
		loggedIn();
		renderWithProviders(<App />, { route: URL_ });
		expect(await screen.findByRole("link", { name: "Edit" })).toHaveAttribute("href", `/plans/${planDetail.id}/edit`);
	});

	it("hides owner actions on someone else's public plan", async () => {
		loggedIn();
		server.use(http.get(`/api/plans/${planDetail.id}`, () => HttpResponse.json({ ...planDetail, isOwner: false, isPublic: true })));
		renderWithProviders(<App />, { route: URL_ });
		await screen.findByRole("heading", { level: 1, name: "Push day" });
		expect(screen.queryByRole("link", { name: "Edit" })).toBeNull();
		expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
		expect(screen.getByText("by freddy")).toBeInTheDocument();
	});

	it("says when the plan doesn't exist", async () => {
		loggedIn();
		renderWithProviders(<App />, { route: "/plans/6b2b178d13d82d2a0c5b9999" });
		expect(await screen.findByText("We couldn't find that plan.")).toBeInTheDocument();
	});

	it("offers Try again on a server error", async () => {
		loggedIn();
		let calls = 0;
		server.use(http.get(`/api/plans/${planDetail.id}`, () => (++calls === 1 ? HttpResponse.json({}, { status: 500 }) : HttpResponse.json(planDetail))));
		const { user } = renderWithProviders(<App />, { route: URL_ });
		await user.click(await screen.findByRole("button", { name: "Try again" }));
		expect(await screen.findByRole("heading", { level: 1, name: "Push day" })).toBeInTheDocument();
	});

	it("shows an error if deleting fails and stays on the page", async () => {
		loggedIn();
		server.use(http.delete(`/api/plans/${planDetail.id}`, () => HttpResponse.json({}, { status: 500 })));
		const { user } = renderWithProviders(<App />, { route: URL_ });
		await user.click(await screen.findByRole("button", { name: "Delete" }));
		await user.click(screen.getByRole("button", { name: "Tap again to delete" }));
		expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't delete the plan. Try again.");
		expect(currentLocation()).toBe(URL_);
	});
});
