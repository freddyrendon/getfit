import { describe, it, expect } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { Route, Routes } from "react-router";

import App from "../../App.jsx";
import RequireAuth from "./RequireAuth.jsx";
import { renderWithProviders, currentLocation } from "../../test/render.jsx";
import { server } from "../../test/server.js";
import { userFixture } from "../../test/fixtures.js";

const loggedIn = () => server.use(http.get("/api/auth/session", () => HttpResponse.json({ user: userFixture })));

const Protected = () => (
	<Routes>
		<Route
			path="/secret"
			element={
				<RequireAuth>
					<h1>Secret page</h1>
				</RequireAuth>
			}
		/>
		<Route path="*" element={null} />
	</Routes>
);

describe("RequireAuth", () => {
	it("sends logged-out users to log in, remembering the page", async () => {
		renderWithProviders(<Protected />, { route: "/secret?tab=2" });
		await waitFor(() => expect(currentLocation()).toBe("/login?next=%2Fsecret%3Ftab%3D2"));
		expect(screen.queryByRole("heading", { name: "Secret page" })).toBeNull();
	});

	it("shows the page to logged-in users", async () => {
		loggedIn();
		renderWithProviders(<Protected />, { route: "/secret" });
		expect(await screen.findByRole("heading", { name: "Secret page" })).toBeInTheDocument();
	});
});

describe("expired session", () => {
	it("any 401 from the API switches the header to logged out", async () => {
		loggedIn();
		server.use(http.get("/api/exercises", () => HttpResponse.json({ error: "Not logged in" }, { status: 401 })));
		renderWithProviders(<App />, { route: "/exercises" });
		expect(await screen.findByRole("link", { name: "Log in" })).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Log out" })).toBeNull();
	});
});

describe("auth page links", () => {
	it("the header Sign up link remembers the current page", async () => {
		renderWithProviders(<App />, { route: "/exercises?muscle=biceps" });
		expect(await screen.findByRole("link", { name: "Sign up" })).toHaveAttribute(
			"href",
			"/signup?next=%2Fexercises%3Fmuscle%3Dbiceps",
		);
	});

	it("a logged-in user opening the login page goes straight to next", async () => {
		loggedIn();
		renderWithProviders(<App />, { route: "/login?next=/exercises" });
		await waitFor(() => expect(currentLocation()).toBe("/exercises"));
	});
});
