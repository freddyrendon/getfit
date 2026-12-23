import { describe, it, expect } from "vitest";
import { screen, waitFor, within, fireEvent } from "@testing-library/react";
import { http, HttpResponse } from "msw";

import App from "../App.jsx";
import { renderWithProviders, currentLocation } from "../test/render.jsx";
import { server } from "../test/server.js";
import { planDetail, userFixture, exerciseFixtures } from "../test/fixtures.js";
import { summaryOf } from "../features/plans/planDraft.js";

const loggedIn = () => server.use(http.get("/api/auth/session", () => HttpResponse.json({ user: userFixture })));
const rows = () => within(screen.getByRole("list", { name: "Exercises in this plan" })).queryAllByRole("listitem");

function captureBody(method, path, response) {
	const bodies = [];
	server.use(
		http[method](path, async ({ request }) => {
			bodies.push(await request.json());
			return response();
		}),
	);
	return bodies;
}

async function addExercise(user, name) {
	await user.click(screen.getByRole("button", { name: "Add exercise" }));
	const dialog = await screen.findByRole("dialog", { name: "Add an exercise" });
	await user.click(await within(dialog).findByRole("button", { name: `Add ${name}` }));
	await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
}

describe("new plan", () => {
	it("builds a plan and saves exactly what was entered", async () => {
		loggedIn();
		const bodies = captureBody("post", "/api/plans", () => HttpResponse.json({ ...planDetail, id: "6b2b178d13d82d2a0c5b0042" }, { status: 201 }));
		const { user } = renderWithProviders(<App />, { route: "/plans/new" });
		await user.type(await screen.findByLabelText("Name"), "Arm day");
		await user.type(screen.getByLabelText("Description"), "Quick one");
		await addExercise(user, "Barbell Curl");
		await addExercise(user, "Aqua Jogging");
		expect(rows()).toHaveLength(2);

		const curl = rows()[0];
		await user.click(within(curl).getByRole("button", { name: "Increase sets" }));
		await user.click(within(curl).getByRole("button", { name: "Increase weight" }));
		await user.click(within(curl).getByRole("button", { name: "Increase weight" }));
		await user.selectOptions(within(curl).getByLabelText("Rest"), "60");
		await user.click(within(rows()[1]).getByRole("button", { name: "Move up" }));
		expect(rows()[0]).toHaveTextContent("Aqua Jogging");

		await user.click(screen.getByRole("button", { name: "Save plan" }));
		await waitFor(() => expect(currentLocation()).toBe("/plans/6b2b178d13d82d2a0c5b0042"));
		expect(bodies).toEqual([
			{
				title: "Arm day",
				description: "Quick one",
				items: [
					{ exercise: "Aqua_Jogging", sets: 3, durationSec: 60, weight: 0, restSec: 90, notes: "" },
					{ exercise: "Barbell_Curl", sets: 4, reps: 10, weight: 10, restSec: 60, notes: "" },
				],
			},
		]);
	});

	it("needs a name before saving", async () => {
		loggedIn();
		const bodies = captureBody("post", "/api/plans", () => HttpResponse.json({}, { status: 201 }));
		const { user } = renderWithProviders(<App />, { route: "/plans/new" });
		await user.click(await screen.findByRole("button", { name: "Save plan" }));
		expect(await screen.findByText("Give the plan a name")).toBeInTheDocument();
		expect(screen.getByLabelText("Name")).toHaveAttribute("aria-invalid", "true");
		expect(bodies).toHaveLength(0);
	});

	it("switches an exercise between reps and time", async () => {
		loggedIn();
		const { user } = renderWithProviders(<App />, { route: "/plans/new" });
		await screen.findByLabelText("Name");
		await addExercise(user, "Barbell Curl");
		const row = rows()[0];
		expect(within(row).getByLabelText("Reps")).toHaveValue(10);
		await user.click(within(row).getByRole("button", { name: "Time" }));
		expect(within(row).getByRole("button", { name: "Time" })).toHaveAttribute("aria-pressed", "true");
		expect(within(row).queryByLabelText("Reps")).toBeNull();
		expect(within(row).getByLabelText("Time (seconds)")).toHaveValue(60);
	});

	it("removes an exercise", async () => {
		loggedIn();
		const { user } = renderWithProviders(<App />, { route: "/plans/new" });
		await screen.findByLabelText("Name");
		await addExercise(user, "Barbell Curl");
		await user.click(within(rows()[0]).getByRole("button", { name: "Remove" }));
		expect(rows()).toHaveLength(0);
	});

	it("starts with an exercise passed from the exercise page", async () => {
		loggedIn();
		renderWithProviders(<App />, { route: "/plans/new", state: { addExercise: summaryOf(exerciseFixtures[0]) } });
		await screen.findByLabelText("Name");
		expect(rows()).toHaveLength(1);
		expect(rows()[0]).toHaveTextContent("Barbell Curl");
	});

	it("keeps everything and shows an error when saving fails", async () => {
		loggedIn();
		server.use(http.post("/api/plans", () => HttpResponse.json({}, { status: 500 })));
		const { user } = renderWithProviders(<App />, { route: "/plans/new" });
		await user.type(await screen.findByLabelText("Name"), "Arm day");
		await addExercise(user, "Barbell Curl");
		await user.click(screen.getByRole("button", { name: "Save plan" }));
		expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't save the plan. Try again.");
		expect(screen.getByLabelText("Name")).toHaveValue("Arm day");
		expect(rows()).toHaveLength(1);
		expect(currentLocation()).toBe("/plans/new");
	});

	it("warns before leaving the page with unsaved changes", async () => {
		loggedIn();
		const { user } = renderWithProviders(<App />, { route: "/plans/new" });
		const before = new Event("beforeunload", { cancelable: true });
		fireEvent(window, before);
		expect(before.defaultPrevented).toBe(false);
		await user.type(await screen.findByLabelText("Name"), "x");
		const after = new Event("beforeunload", { cancelable: true });
		fireEvent(window, after);
		expect(after.defaultPrevented).toBe(true);
	});
});

describe("exercise picker", () => {
	it("searches and closes with Escape", async () => {
		loggedIn();
		const searches = [];
		server.events.on("request:start", ({ request }) => {
			const url = new URL(request.url);
			if (url.pathname === "/api/exercises") searches.push(url.searchParams.get("q"));
		});
		const { user } = renderWithProviders(<App />, { route: "/plans/new" });
		await screen.findByLabelText("Name");
		await user.click(screen.getByRole("button", { name: "Add exercise" }));
		const dialog = await screen.findByRole("dialog", { name: "Add an exercise" });
		const search = within(dialog).getByLabelText("Search exercises");
		expect(search).toHaveFocus();
		await user.type(search, "curl");
		await waitFor(() => expect(searches).toContain("curl"));
		await user.keyboard("{Escape}");
		expect(screen.queryByRole("dialog")).toBeNull();
		expect(screen.getByRole("button", { name: "Add exercise" })).toHaveFocus();
	});
});

describe("edit plan", () => {
	const editUrl = `/plans/${planDetail.id}/edit`;

	it("loads the plan and shows the server's error on the right exercise", async () => {
		loggedIn();
		const bodies = captureBody("put", `/api/plans/${planDetail.id}`, () =>
			HttpResponse.json({ errors: { "items.3.exercise": "Unknown exercise" } }, { status: 400 }),
		);
		const { user } = renderWithProviders(<App />, { route: editUrl });
		expect(await screen.findByLabelText("Name")).toHaveValue("Push day");
		expect(rows()).toHaveLength(4);
		expect(rows()[3]).toHaveTextContent("Exercise no longer available");
		await user.click(screen.getByRole("button", { name: "Save plan" }));
		expect(await within(rows()[3]).findByText("Unknown exercise")).toBeInTheDocument();
		expect(screen.getByRole("alert")).toHaveTextContent("Fix the highlighted fields");
		expect(bodies[0].items).toHaveLength(4);
	});

	it("saves changes and returns to the plan", async () => {
		loggedIn();
		const bodies = captureBody("put", `/api/plans/${planDetail.id}`, () => HttpResponse.json(planDetail));
		const { user } = renderWithProviders(<App />, { route: editUrl });
		const name = await screen.findByLabelText("Name");
		await user.clear(name);
		await user.type(name, "Push day v2");
		await user.click(within(rows()[3]).getByRole("button", { name: "Remove" }));
		await user.click(screen.getByRole("button", { name: "Save plan" }));
		await waitFor(() => expect(currentLocation()).toBe(`/plans/${planDetail.id}`));
		expect(bodies[0].title).toBe("Push day v2");
		expect(bodies[0].items.map((i) => i.exercise)).toEqual(["Barbell_Bench_Press_-_Medium_Grip", "Barbell_Curl", "Aqua_Jogging"]);
		expect(bodies[0].items[0]).toEqual({ exercise: "Barbell_Bench_Press_-_Medium_Grip", sets: 3, reps: 10, weight: 135, restSec: 90, notes: "Pause at the bottom" });
	});

	it("won't edit someone else's plan", async () => {
		loggedIn();
		server.use(http.get(`/api/plans/${planDetail.id}`, () => HttpResponse.json({ ...planDetail, isOwner: false, isPublic: true })));
		renderWithProviders(<App />, { route: editUrl });
		expect(await screen.findByText("You can only edit your own plans.")).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Save plan" })).toBeNull();
	});
});

describe("keeping work safe (review fixes)", () => {
	const editUrl = `/plans/${planDetail.id}/edit`;

	it("keeps the edit form when saving an existing plan fails", async () => {
		loggedIn();
		let gets = 0;
		server.use(
			http.put(`/api/plans/${planDetail.id}`, () => HttpResponse.json({}, { status: 500 })),
			http.get(`/api/plans/${planDetail.id}`, () => (++gets === 1 ? HttpResponse.json(planDetail) : HttpResponse.json({}, { status: 500 }))),
		);
		const { user } = renderWithProviders(<App />, { route: editUrl });
		const name = await screen.findByLabelText("Name");
		await user.clear(name);
		await user.type(name, "Push day v2");
		await user.click(screen.getByRole("button", { name: "Save plan" }));
		expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't save the plan. Try again.");
		await new Promise((r) => setTimeout(r, 50));
		expect(screen.getByLabelText("Name")).toHaveValue("Push day v2");
		expect(gets).toBe(1);
	});

	it("saves the number typed into a box when Enter submits the form", async () => {
		loggedIn();
		const bodies = captureBody("put", `/api/plans/${planDetail.id}`, () => HttpResponse.json(planDetail));
		const { user } = renderWithProviders(<App />, { route: editUrl });
		await screen.findByLabelText("Name");
		const reps = within(rows()[0]).getByLabelText("Reps");
		await user.clear(reps);
		await user.type(reps, "12{Enter}");
		await waitFor(() => expect(bodies).toHaveLength(1));
		expect(bodies[0].items[0].reps).toBe(12);
	});

	it("brings back unsaved changes after leaving inside the app", async () => {
		loggedIn();
		const { user } = renderWithProviders(<App />, { route: "/plans/new" });
		await user.type(await screen.findByLabelText("Name"), "Arm day");
		await addExercise(user, "Barbell Curl");
		await user.click(screen.getByRole("link", { name: "Exercises" }));
		await waitFor(() => expect(currentLocation()).toBe("/exercises"));
		await user.click(screen.getByRole("link", { name: "My plans" }));
		await user.click(await screen.findByRole("link", { name: "New plan" }));
		expect(await screen.findByLabelText("Name")).toHaveValue("Arm day");
		expect(rows()).toHaveLength(1);
		expect(screen.getByText("Restored your unsaved changes.")).toBeInTheDocument();
	});

	it("keeps the draft through a login when the session expires during save", async () => {
		loggedIn();
		server.use(http.post("/api/plans", () => HttpResponse.json({ error: "Log in first" }, { status: 401 })));
		const { user } = renderWithProviders(<App />, { route: "/plans/new" });
		await user.type(await screen.findByLabelText("Name"), "Arm day");
		server.use(http.get("/api/auth/session", () => HttpResponse.json({ user: null })));
		await user.click(screen.getByRole("button", { name: "Save plan" }));
		await waitFor(() => expect(currentLocation()).toBe("/login?next=%2Fplans%2Fnew"));
		server.use(
			http.post("/api/auth/login", () => HttpResponse.json({ user: userFixture })),
			http.get("/api/auth/session", () => HttpResponse.json({ user: userFixture })),
		);
		await user.type(screen.getByLabelText("Email"), "freddy@example.com");
		await user.type(screen.getByLabelText("Password"), "supersecret1");
		await user.click(screen.getByRole("button", { name: "Log in" }));
		await waitFor(() => expect(currentLocation()).toBe("/plans/new"));
		expect(await screen.findByLabelText("Name")).toHaveValue("Arm day");
	});

	it("asks before Cancel throws changes away, then forgets them", async () => {
		loggedIn();
		const { user } = renderWithProviders(<App />, { route: "/plans/new" });
		await user.type(await screen.findByLabelText("Name"), "Arm day");
		await user.click(screen.getByRole("button", { name: "Cancel" }));
		expect(currentLocation()).toBe("/plans/new");
		await user.click(screen.getByRole("button", { name: "Tap again to discard" }));
		await waitFor(() => expect(currentLocation()).toBe("/plans"));
		await user.click(await screen.findByRole("link", { name: "New plan" }));
		expect(await screen.findByLabelText("Name")).toHaveValue("");
	});

	it("leaves straight away with Cancel when nothing changed", async () => {
		loggedIn();
		const { user } = renderWithProviders(<App />, { route: editUrl });
		await screen.findByLabelText("Name");
		await user.click(screen.getByRole("button", { name: "Cancel" }));
		await waitFor(() => expect(currentLocation()).toBe(`/plans/${planDetail.id}`));
	});

	it("doesn't restore an edit draft made against an older version of the plan", async () => {
		loggedIn();
		const { user, unmount } = renderWithProviders(<App />, { route: editUrl });
		const name = await screen.findByLabelText("Name");
		await user.clear(name);
		await user.type(name, "Old edit");
		unmount();
		server.use(http.get(`/api/plans/${planDetail.id}`, () => HttpResponse.json({ ...planDetail, updatedAt: "2026-12-22T09:00:00.000Z" })));
		renderWithProviders(<App />, { route: editUrl });
		expect(await screen.findByLabelText("Name")).toHaveValue("Push day");
	});
});
