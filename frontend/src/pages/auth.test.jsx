import { describe, it, expect } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";

import App from "../App.jsx";
import { renderWithProviders, currentLocation } from "../test/render.jsx";
import { server } from "../test/server.js";
import { userFixture } from "../test/fixtures.js";

const loggedIn = () => server.use(http.get("/api/auth/session", () => HttpResponse.json({ user: userFixture })));

async function fillLogin(user, email = "freddy@example.com", password = "supersecret1") {
	await user.type(screen.getByLabelText("Email"), email);
	await user.type(screen.getByLabelText("Password"), password);
	await user.click(screen.getByRole("button", { name: "Log in" }));
}

describe("header login state", () => {
	it("shows Log in and Sign up when logged out", async () => {
		renderWithProviders(<App />);
		expect(await screen.findByRole("link", { name: "Log in" })).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Sign up" })).toHaveAttribute("href", "/signup");
	});

	it("shows the username and logs out", async () => {
		loggedIn();
		let loggedOut = false;
		server.use(http.post("/api/auth/logout", () => ((loggedOut = true), new HttpResponse(null, { status: 204 }))));
		const { user } = renderWithProviders(<App />);
		expect(await screen.findByText("freddy")).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Log out" }));
		expect(await screen.findByRole("link", { name: "Log in" })).toBeInTheDocument();
		expect(loggedOut).toBe(true);
	});

	it("still shows the logged-out header when the server can't be reached", async () => {
		server.use(http.get("/api/auth/session", () => HttpResponse.error()));
		renderWithProviders(<App />);
		expect(await screen.findByRole("link", { name: "Log in" })).toBeInTheDocument();
	});

	it("the Log in link remembers the current page", async () => {
		renderWithProviders(<App />, { route: "/no-such-page?x=1" });
		const link = await screen.findByRole("link", { name: "Log in" });
		expect(link).toHaveAttribute("href", "/login?next=%2Fno-such-page%3Fx%3D1");
	});
});

describe("sign up", () => {
	it("checks the password length before sending anything", async () => {
		let called = false;
		server.use(http.post("/api/auth/register", () => ((called = true), HttpResponse.json({}))));
		const { user } = renderWithProviders(<App />, { route: "/signup" });
		await user.type(screen.getByLabelText("Username"), "freddy");
		await user.type(screen.getByLabelText("Email"), "freddy@example.com");
		await user.type(screen.getByLabelText("Password"), "short");
		await user.click(screen.getByRole("button", { name: "Create account" }));
		expect(await screen.findByText("Password must be at least 8 characters")).toBeInTheDocument();
		expect(screen.getByLabelText("Password")).toHaveAttribute("aria-invalid", "true");
		expect(called).toBe(false);
	});

	it("shows the server's error next to the field", async () => {
		server.use(
			http.post("/api/auth/register", () =>
				HttpResponse.json({ errors: { email: "Email is already registered" } }, { status: 409 }),
			),
		);
		const { user } = renderWithProviders(<App />, { route: "/signup" });
		await user.type(screen.getByLabelText("Username"), "freddy");
		await user.type(screen.getByLabelText("Email"), "freddy@example.com");
		await user.type(screen.getByLabelText("Password"), "supersecret1");
		await user.click(screen.getByRole("button", { name: "Create account" }));
		const message = await screen.findByText("Email is already registered");
		expect(screen.getByLabelText("Email")).toHaveAccessibleDescription("Email is already registered");
		expect(message).toBeInTheDocument();
	});

	it("signs up, logs in and goes home", async () => {
		server.use(http.post("/api/auth/register", () => HttpResponse.json({ user: userFixture }, { status: 201 })));
		const { user } = renderWithProviders(<App />, { route: "/signup" });
		await user.type(screen.getByLabelText("Username"), "freddy");
		await user.type(screen.getByLabelText("Email"), "freddy@example.com");
		await user.type(screen.getByLabelText("Password"), "supersecret1");
		await user.click(screen.getByRole("button", { name: "Create account" }));
		await waitFor(() => expect(currentLocation()).toBe("/"));
		expect(await screen.findByText("freddy")).toBeInTheDocument();
	});
});

describe("log in", () => {
	it("returns to the page in ?next after logging in", async () => {
		server.use(http.post("/api/auth/login", () => HttpResponse.json({ user: userFixture })));
		const { user } = renderWithProviders(<App />, { route: "/login?next=/exercises" });
		await fillLogin(user);
		await waitFor(() => expect(currentLocation()).toBe("/exercises"));
		expect(await screen.findByRole("button", { name: "Log out" })).toBeInTheDocument();
	});

	it("ignores a ?next that points to another site", async () => {
		server.use(http.post("/api/auth/login", () => HttpResponse.json({ user: userFixture })));
		const { user } = renderWithProviders(<App />, { route: "/login?next=//evil.com" });
		await fillLogin(user);
		await waitFor(() => expect(currentLocation()).toBe("/"));
	});

	it("shows wrong email or password in an alert", async () => {
		server.use(http.post("/api/auth/login", () => HttpResponse.json({ error: "Invalid email or password" }, { status: 401 })));
		const { user } = renderWithProviders(<App />, { route: "/login" });
		await fillLogin(user);
		expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password");
	});

	it("shows the rate limit message", async () => {
		server.use(
			http.post("/api/auth/login", () => HttpResponse.json({ error: "Too many attempts, try again later" }, { status: 429 })),
		);
		const { user } = renderWithProviders(<App />, { route: "/login" });
		await fillLogin(user);
		expect(await screen.findByRole("alert")).toHaveTextContent("Too many attempts, try again later");
	});

	it("explains when the server can't be reached", async () => {
		server.use(http.post("/api/auth/login", () => HttpResponse.error()));
		const { user } = renderWithProviders(<App />, { route: "/login" });
		await fillLogin(user);
		expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't reach the server");
	});

	it("links to sign up, keeping ?next", async () => {
		renderWithProviders(<App />, { route: "/login?next=/exercises" });
		expect(await screen.findByRole("link", { name: "Create an account" })).toHaveAttribute("href", "/signup?next=%2Fexercises");
	});
});

describe("log out failure", () => {
	it("keeps you logged in and says so when logging out fails", async () => {
		server.use(
			http.get("/api/auth/session", () => HttpResponse.json({ user: userFixture })),
			http.post("/api/auth/logout", () => HttpResponse.error()),
		);
		const { user } = renderWithProviders(<App />);
		await user.click(await screen.findByRole("button", { name: "Log out" }));
		expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't log out. Try again.");
		expect(screen.getByText("freddy")).toBeInTheDocument();
		expect(screen.queryByRole("link", { name: "Log in" })).toBeNull();
	});
});
