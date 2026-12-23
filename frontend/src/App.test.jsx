import { describe, it, expect } from "vitest";
import { screen } from "@testing-library/react";

import App from "./App.jsx";
import { renderWithProviders } from "./test/render.jsx";

describe("App shell", () => {
	it("shows the header with the logo and Exercises link, and a home heading", async () => {
		renderWithProviders(<App />);
		expect(screen.getByRole("link", { name: "GetFit" })).toHaveAttribute("href", "/");
		expect(screen.getByRole("link", { name: "Exercises" })).toHaveAttribute("href", "/exercises");
		expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
	});

	it("shows a 404 page with a way home for unknown routes", () => {
		renderWithProviders(<App />, { route: "/no-such-page" });
		expect(screen.getByRole("heading", { name: "Page not found" })).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Back to home" })).toHaveAttribute("href", "/");
	});
});
