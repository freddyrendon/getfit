import { describe, it, expect } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";

import App from "../../App.jsx";
import { renderWithProviders, currentLocation } from "../../test/render.jsx";
import { server } from "../../test/server.js";
import { planDetail, planListItem, userFixture } from "../../test/fixtures.js";

const loggedIn = () => server.use(http.get("/api/auth/session", () => HttpResponse.json({ user: userFixture })));
const PAGE = "/exercises/Barbell_Curl";

describe("Add to plan", () => {
	it("asks logged-out visitors to log in first", async () => {
		renderWithProviders(<App />, { route: PAGE });
		expect(await screen.findByRole("link", { name: "Log in to add to a plan" })).toHaveAttribute(
			"href",
			"/login?next=%2Fexercises%2FBarbell_Curl",
		);
	});

	it("adds the exercise to the end of a chosen plan", async () => {
		loggedIn();
		const bodies = [];
		server.use(
			http.put(`/api/plans/${planDetail.id}`, async ({ request }) => {
				bodies.push(await request.json());
				return HttpResponse.json(planDetail);
			}),
		);
		const { user } = renderWithProviders(<App />, { route: PAGE });
		await user.click(await screen.findByRole("button", { name: "Add to plan" }));
		const menu = screen.getByRole("group", { name: "Your plans" });
		await user.click(await within(menu).findByRole("button", { name: /Push day/ }));
		expect((await screen.findByText(/Added to Push day/)).closest("[role=status]")).not.toBeNull();
		expect(screen.getByRole("link", { name: "View plan" })).toHaveAttribute("href", `/plans/${planDetail.id}`);
		expect(bodies).toHaveLength(1);
		expect(bodies[0].title).toBe("Push day");
		expect(bodies[0].items).toHaveLength(5);
		expect(bodies[0].items[0]).toEqual({
			exercise: "Barbell_Bench_Press_-_Medium_Grip",
			sets: 3,
			reps: 10,
			weight: 135,
			restSec: 90,
			notes: "Pause at the bottom",
		});
		expect(bodies[0].items[4]).toEqual({ exercise: "Barbell_Curl", sets: 3, reps: 10, weight: 0, restSec: 90, notes: "" });
	});

	it("starts a new plan with the exercise", async () => {
		loggedIn();
		const { user } = renderWithProviders(<App />, { route: PAGE });
		await user.click(await screen.findByRole("button", { name: "Add to plan" }));
		await user.click(screen.getByRole("button", { name: "New plan with this exercise" }));
		await waitFor(() => expect(currentLocation()).toBe("/plans/new"));
		const rows = within(await screen.findByRole("list", { name: "Exercises in this plan" })).getAllByRole("listitem");
		expect(rows).toHaveLength(1);
		expect(rows[0]).toHaveTextContent("Barbell Curl");
	});

	it("disables a plan that already has 40 exercises", async () => {
		loggedIn();
		server.use(http.get("/api/plans", () => HttpResponse.json({ plans: [{ ...planListItem(), itemCount: 40 }] })));
		const { user } = renderWithProviders(<App />, { route: PAGE });
		await user.click(await screen.findByRole("button", { name: "Add to plan" }));
		expect(await screen.findByRole("button", { name: /Push day \(full\)/ })).toBeDisabled();
	});

	it("says so when adding fails", async () => {
		loggedIn();
		server.use(http.put(`/api/plans/${planDetail.id}`, () => HttpResponse.json({}, { status: 500 })));
		const { user } = renderWithProviders(<App />, { route: PAGE });
		await user.click(await screen.findByRole("button", { name: "Add to plan" }));
		await user.click(await screen.findByRole("button", { name: /Push day/ }));
		expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't add to Push day. Try again.");
	});
});

describe("Add to plan with a removed exercise", () => {
	it("explains why and links to the editor", async () => {
		loggedIn();
		server.use(
			http.put(`/api/plans/${planDetail.id}`, () => HttpResponse.json({ errors: { "items.3.exercise": "Unknown exercise" } }, { status: 400 })),
		);
		const { user } = renderWithProviders(<App />, { route: PAGE });
		await user.click(await screen.findByRole("button", { name: "Add to plan" }));
		await user.click(await screen.findByRole("button", { name: /Push day/ }));
		const alert = await screen.findByRole("alert");
		expect(alert).toHaveTextContent("Push day has an exercise that's no longer available. Remove it, then try again.");
		expect(within(alert).getByRole("link", { name: "Edit plan" })).toHaveAttribute("href", `/plans/${planDetail.id}/edit`);
	});
});
