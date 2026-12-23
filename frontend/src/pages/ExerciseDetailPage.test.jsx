import { describe, it, expect } from "vitest";
import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";

import App from "../App.jsx";
import { renderWithProviders } from "../test/render.jsx";
import { server } from "../test/server.js";
import { exerciseDetails } from "../test/fixtures.js";

const [curl, bench, aqua] = exerciseDetails;

describe("exercise page", () => {
	it("shows the name, level and numbered instructions, and sets the tab title", async () => {
		renderWithProviders(<App />, { route: "/exercises/Barbell_Curl" });
		expect(await screen.findByRole("heading", { level: 1, name: "Barbell Curl" })).toBeInTheDocument();
		const steps = within(screen.getByRole("list", { name: "How to do it" })).getAllByRole("listitem");
		expect(steps).toHaveLength(curl.instructions.length);
		expect(screen.getByText("Beginner")).toBeInTheDocument();
		expect(document.title).toBe("Barbell Curl · GetFit");
	});

	it("shows the video thumbnail and plays it on tap", async () => {
		const { user } = renderWithProviders(<App />, { route: "/exercises/Barbell_Curl" });
		const play = await screen.findByRole("button", { name: `Play video: ${curl.video.title}` });
		expect(document.querySelector("iframe")).toBeNull();
		expect(screen.getByText(new RegExp(curl.video.channel))).toBeInTheDocument();
		await user.click(play);
		const frame = screen.getByTitle(curl.video.title);
		expect(frame.getAttribute("src")).toMatch(/^https:\/\/www\.youtube-nocookie\.com\/embed\/curlVid0001/);
	});

	it("offers a YouTube search when there is no video yet", async () => {
		renderWithProviders(<App />, { route: "/exercises/Barbell_Bench_Press_-_Medium_Grip" });
		const link = await screen.findByRole("link", { name: /Watch how on YouTube/ });
		expect(link.getAttribute("href")).toContain("search_query=");
		expect(decodeURIComponent(link.getAttribute("href")).replaceAll("+", " ")).toContain(bench.name);
		expect(link).toHaveAttribute("target", "_blank");
	});

	it("switches between the start and finish photos", async () => {
		const { user } = renderWithProviders(<App />, { route: "/exercises/Barbell_Curl" });
		const start = await screen.findByRole("button", { name: "Start" });
		const photo = () => screen.getByRole("img", { name: /Barbell Curl/ });
		expect(start).toHaveAttribute("aria-pressed", "true");
		expect(photo()).toHaveAttribute("src", curl.images[0]);
		await user.click(screen.getByRole("button", { name: "Finish" }));
		expect(photo()).toHaveAttribute("src", curl.images[1]);
	});

	it("shows a placeholder and no toggle when there are no photos", async () => {
		renderWithProviders(<App />, { route: `/exercises/${aqua.slug}` });
		expect(await screen.findByText("No photo")).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Finish" })).toBeNull();
	});

	it("links muscles to the filtered list", async () => {
		renderWithProviders(<App />, { route: "/exercises/Barbell_Curl" });
		const link = await screen.findByRole("link", { name: "Biceps" });
		expect(link).toHaveAttribute("href", "/exercises?muscle=biceps");
	});

	it("goes back to the search the user came from", async () => {
		renderWithProviders(<App />, { route: "/exercises/Barbell_Curl", state: { from: "?muscle=biceps" } });
		expect(await screen.findByRole("link", { name: /All exercises/ })).toHaveAttribute("href", "/exercises?muscle=biceps");
	});

	it("goes back to the full list on a direct visit", async () => {
		renderWithProviders(<App />, { route: "/exercises/Barbell_Curl" });
		expect(await screen.findByRole("link", { name: /All exercises/ })).toHaveAttribute("href", "/exercises");
	});

	it("says when the exercise doesn't exist", async () => {
		renderWithProviders(<App />, { route: "/exercises/nope" });
		expect(await screen.findByText("We couldn't find that exercise.")).toBeInTheDocument();
	});

	it("offers Try again when the server fails", async () => {
		let calls = 0;
		server.use(
			http.get("/api/exercises/:slug", () =>
				++calls === 1 ? HttpResponse.json({ error: "Something went wrong" }, { status: 500 }) : HttpResponse.json(curl),
			),
		);
		const { user } = renderWithProviders(<App />, { route: "/exercises/Barbell_Curl" });
		await user.click(await screen.findByRole("button", { name: "Try again" }));
		expect(await screen.findByRole("heading", { level: 1, name: "Barbell Curl" })).toBeInTheDocument();
	});
});
