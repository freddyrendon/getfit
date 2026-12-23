import { describe, it, expect, vi, afterEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";

import App from "../../App.jsx";
import { renderWithProviders, currentLocation } from "../../test/render.jsx";

describe("navigation", () => {
	afterEach(() => vi.restoreAllMocks());

	it("starts a new page at the top", async () => {
		const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
		const { user } = renderWithProviders(<App />, { route: "/exercises" });
		scrollTo.mockClear();
		await user.click(await screen.findByRole("link", { name: /Barbell Curl/ }));
		await waitFor(() => expect(currentLocation()).toBe("/exercises/Barbell_Curl"));
		expect(scrollTo).toHaveBeenCalledWith(0, 0);
	});
});
