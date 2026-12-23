import { describe, it, expect } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";

import App from "../App.jsx";
import { renderWithProviders, currentLocation } from "../test/render.jsx";
import { server, captureRequests } from "../test/server.js";
import { listPage } from "../test/fixtures.js";

const lastRequest = (urls) => urls.at(-1).searchParams;

describe("exercise browser", () => {
	it("lists exercises with a count, linking to their pages", async () => {
		renderWithProviders(<App />, { route: "/exercises" });
		expect(await screen.findByText("3 exercises")).toBeInTheDocument();
		const curl = screen.getByRole("link", { name: /Barbell Curl/ });
		expect(curl).toHaveAttribute("href", "/exercises/Barbell_Curl");
		expect(within(curl).getByRole("img", { name: "Barbell Curl" })).toBeInTheDocument();
	});

	it("shows a placeholder for an exercise with no photo", async () => {
		renderWithProviders(<App />, { route: "/exercises" });
		const card = await screen.findByRole("link", { name: /Aqua Jogging/ });
		expect(within(card).getByText("No photo")).toBeInTheDocument();
	});

	it("puts the chosen muscle in the URL and the request", async () => {
		const urls = captureRequests("/api/exercises");
		const { user } = renderWithProviders(<App />, { route: "/exercises" });
		await screen.findByText("3 exercises");
		await user.selectOptions(screen.getByLabelText("Muscle"), "biceps");
		await waitFor(() => expect(currentLocation()).toBe("/exercises?muscle=biceps"));
		await waitFor(() => expect(lastRequest(urls).get("muscle")).toBe("biceps"));
	});

	it("searches once after typing stops", async () => {
		const urls = captureRequests("/api/exercises");
		const { user } = renderWithProviders(<App />, { route: "/exercises" });
		await screen.findByText("3 exercises");
		await user.type(screen.getByLabelText("Search exercises"), "curl");
		await waitFor(() => expect(lastRequest(urls).get("q")).toBe("curl"));
		expect(urls.filter((u) => u.searchParams.has("q"))).toHaveLength(1);
		expect(currentLocation()).toBe("/exercises?q=curl");
	});

	it("restores filters and page from the URL", async () => {
		server.use(http.get("/api/exercises", () => HttpResponse.json(listPage(undefined, { page: 3, total: 100 }))));
		const urls = captureRequests("/api/exercises");
		renderWithProviders(<App />, { route: "/exercises?muscle=biceps&page=3" });
		await waitFor(() => expect(urls.length).toBeGreaterThan(0));
		expect(lastRequest(urls).get("page")).toBe("3");
		expect(lastRequest(urls).get("muscle")).toBe("biceps");
		expect(screen.getByLabelText("Muscle")).toHaveValue("biceps");
	});

	it("ignores unknown values in the URL", async () => {
		const urls = captureRequests("/api/exercises");
		renderWithProviders(<App />, { route: "/exercises?muscle=wings" });
		await screen.findByText("3 exercises");
		expect(urls).toHaveLength(1);
		expect(lastRequest(urls).has("muscle")).toBe(false);
	});

	it("shows an error with Try again when the API fails", async () => {
		let calls = 0;
		server.use(
			http.get("/api/exercises", () =>
				++calls === 1 ? HttpResponse.json({ error: "Something went wrong" }, { status: 500 }) : HttpResponse.json(listPage()),
			),
		);
		const { user } = renderWithProviders(<App />, { route: "/exercises" });
		expect(await screen.findByText("Couldn't load exercises.")).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Try again" }));
		expect(await screen.findByText("3 exercises")).toBeInTheDocument();
	});

	it("explains when nothing matches, with a way to clear filters", async () => {
		server.use(http.get("/api/exercises", () => HttpResponse.json(listPage([], { total: 0 }))));
		const { user } = renderWithProviders(<App />, { route: "/exercises?level=expert" });
		expect(await screen.findByText("No exercises match these filters.")).toBeInTheDocument();
		await user.click(screen.getAllByRole("button", { name: "Clear filters" })[0]);
		await waitFor(() => expect(currentLocation()).toBe("/exercises"));
	});

	it("pages forward, and a new filter goes back to page 1", async () => {
		server.use(http.get("/api/exercises", ({ request }) => {
			const page = Number(new URL(request.url).searchParams.get("page") ?? 1);
			return HttpResponse.json(listPage(undefined, { page, total: 60 }));
		}));
		const { user } = renderWithProviders(<App />, { route: "/exercises" });
		expect(await screen.findByText("Page 1 of 3")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
		await user.click(screen.getByRole("button", { name: "Next" }));
		await waitFor(() => expect(currentLocation()).toBe("/exercises?page=2"));
		expect(await screen.findByText("Page 2 of 3")).toBeInTheDocument();
		await user.selectOptions(screen.getByLabelText("Level"), "beginner");
		await waitFor(() => expect(currentLocation()).toBe("/exercises?level=beginner"));
	});

	it("folds the filters behind a button on small screens", async () => {
		const { user } = renderWithProviders(<App />, { route: "/exercises" });
		const toggle = await screen.findByRole("button", { name: "Filters" });
		expect(toggle).toHaveAttribute("aria-expanded", "false");
		await user.click(toggle);
		expect(toggle).toHaveAttribute("aria-expanded", "true");
	});

	it("keeps a space typed after a pause, so words don't run together", async () => {
		const urls = captureRequests("/api/exercises");
		const { user } = renderWithProviders(<App />, { route: "/exercises" });
		await screen.findByText("3 exercises");
		const box = screen.getByLabelText("Search exercises");
		await user.type(box, "barbell ");
		await waitFor(() => expect(lastRequest(urls).get("q")).toBe("barbell"));
		await user.type(box, "curl");
		expect(box).toHaveValue("barbell curl");
		await waitFor(() => expect(lastRequest(urls).get("q")).toBe("barbell curl"));
	});

	it("sends a page past the end back to the last page", async () => {
		server.use(http.get("/api/exercises", ({ request }) => {
			const page = Number(new URL(request.url).searchParams.get("page") ?? 1);
			return HttpResponse.json(listPage(page <= 2 ? undefined : [], { page, total: 30 }));
		}));
		renderWithProviders(<App />, { route: "/exercises?muscle=neck&page=9" });
		await waitFor(() => expect(currentLocation()).toBe("/exercises?muscle=neck&page=2"));
		expect(await screen.findByText("Page 2 of 2")).toBeInTheDocument();
	});
});
