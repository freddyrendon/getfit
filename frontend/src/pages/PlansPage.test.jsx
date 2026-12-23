import { describe, it, expect } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";

import App from "../App.jsx";
import { renderWithProviders, currentLocation } from "../test/render.jsx";
import { server } from "../test/server.js";
import { userFixture } from "../test/fixtures.js";

const loggedIn = () => server.use(http.get("/api/auth/session", () => HttpResponse.json({ user: userFixture })));

describe("My plans", () => {
	it("sends logged-out visitors to log in", async () => {
		renderWithProviders(<App />, { route: "/plans" });
		await waitFor(() => expect(currentLocation()).toBe("/login?next=%2Fplans"));
	});

	it("lists my plans with exercise counts", async () => {
		loggedIn();
		renderWithProviders(<App />, { route: "/plans" });
		expect(await screen.findByRole("heading", { level: 1, name: "My plans" })).toBeInTheDocument();
		const card = screen.getByRole("link", { name: /Push day/ });
		expect(card).toHaveAttribute("href", "/plans/6b2b178d13d82d2a0c5b0001");
		expect(within(card).getByText("4 exercises")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "New plan" })).toHaveAttribute("href", "/plans/new");
	});

	it("shows My plans in the header when logged in", async () => {
		loggedIn();
		renderWithProviders(<App />);
		expect(await screen.findByRole("link", { name: "My plans" })).toHaveAttribute("href", "/plans");
	});

	it("invites you to create a first plan", async () => {
		loggedIn();
		server.use(http.get("/api/plans", () => HttpResponse.json({ plans: [] })));
		renderWithProviders(<App />, { route: "/plans" });
		expect(await screen.findByText("No plans yet")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Create your first plan" })).toHaveAttribute("href", "/plans/new");
	});

	it("offers Try again when plans fail to load", async () => {
		loggedIn();
		let calls = 0;
		server.use(http.get("/api/plans", () => (++calls === 1 ? HttpResponse.json({}, { status: 500 }) : HttpResponse.json({ plans: [] }))));
		const { user } = renderWithProviders(<App />, { route: "/plans" });
		await user.click(await screen.findByRole("button", { name: "Try again" }));
		expect(await screen.findByText("No plans yet")).toBeInTheDocument();
	});
});
