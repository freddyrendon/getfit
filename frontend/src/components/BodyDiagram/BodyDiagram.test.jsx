import { describe, it, expect, vi } from "vitest";
import { render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import BodyDiagram from "./BodyDiagram.jsx";
import { REGIONS } from "./regions.js";
import App from "../../App.jsx";
import { renderWithProviders, currentLocation } from "../../test/render.jsx";
import { filterFixtures } from "../../test/fixtures.js";

const figure = () => screen.getByRole("group", { name: "Body diagram" });

describe("REGIONS", () => {
	it("covers every muscle in the exercise data", () => {
		const covered = new Set(REGIONS.map((r) => r.muscle));
		expect([...covered].sort()).toEqual(filterFixtures.muscles);
	});

	it("has front and back views with drawable paths", () => {
		expect(new Set(REGIONS.map((r) => r.view))).toEqual(new Set(["front", "back"]));
		for (const r of REGIONS) expect(r.d).toMatch(/^M/);
	});
});

describe("BodyDiagram", () => {
	it("selects a muscle by clicking its region", async () => {
		const onSelect = vi.fn();
		render(<BodyDiagram selected="" onSelect={onSelect} />);
		await userEvent.click(within(figure()).getByRole("button", { name: "Biceps" }));
		expect(onSelect).toHaveBeenCalledWith("biceps");
	});

	it("selects with the keyboard", async () => {
		const onSelect = vi.fn();
		render(<BodyDiagram selected="" onSelect={onSelect} />);
		within(figure()).getByRole("button", { name: "Lats" }).focus();
		await userEvent.keyboard("{Enter}");
		expect(onSelect).toHaveBeenCalledWith("lats");
		await userEvent.keyboard(" ");
		expect(onSelect).toHaveBeenCalledTimes(2);
	});

	it("marks every region of the selected muscle", () => {
		const { container } = render(<BodyDiagram selected="chest" onSelect={() => {}} />);
		expect(within(figure()).getByRole("button", { name: "Chest" })).toHaveAttribute("aria-pressed", "true");
		const chest = container.querySelectorAll('[data-muscle="chest"]');
		expect(chest.length).toBeGreaterThan(1);
		for (const el of chest) expect(el).toHaveAttribute("data-selected", "true");
		expect(within(figure()).getByRole("button", { name: "Biceps" })).toHaveAttribute("aria-pressed", "false");
	});

	it("also lists every muscle as a plain button", () => {
		render(<BodyDiagram selected="" onSelect={() => {}} />);
		const list = screen.getByRole("list", { name: "All muscles" });
		expect(within(list).getAllByRole("button")).toHaveLength(17);
		expect(within(list).getByRole("button", { name: "Middle back" })).toBeInTheDocument();
	});
});

describe("home page", () => {
	it("opens the exercises for the muscle tapped on the body", async () => {
		const { user } = renderWithProviders(<App />);
		expect(screen.getByRole("heading", { level: 1, name: "Find the right exercise for every muscle" })).toBeInTheDocument();
		await user.click(within(figure()).getByRole("button", { name: "Hamstrings" }));
		await waitFor(() => expect(currentLocation()).toBe("/exercises?muscle=hamstrings"));
	});

	it("links to the whole library", () => {
		renderWithProviders(<App />);
		expect(screen.getByRole("link", { name: "Browse all 897 exercises" })).toHaveAttribute("href", "/exercises");
	});
});

describe("exercise browser body picker", () => {
	it("filters by the muscle picked on the body, and picking it again clears it", async () => {
		const { user } = renderWithProviders(<App />, { route: "/exercises" });
		const toggle = await screen.findByRole("button", { name: "Pick on body" });
		expect(toggle).toHaveAttribute("aria-expanded", "false");
		await user.click(toggle);
		await user.click(within(figure()).getByRole("button", { name: "Glutes" }));
		await waitFor(() => expect(currentLocation()).toBe("/exercises?muscle=glutes"));
		await user.click(within(figure()).getByRole("button", { name: "Glutes" }));
		await waitFor(() => expect(currentLocation()).toBe("/exercises"));
	});
});
