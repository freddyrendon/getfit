import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";

import { makeStore } from "../app/store.js";

// Shows the current URL so tests can assert where navigation ended up.
function LocationProbe() {
	const location = useLocation();
	return <output data-testid="location">{location.pathname + location.search}</output>;
}

export const currentLocation = () => screen.getByTestId("location").textContent;

export function renderWithProviders(ui, { route = "/", state } = {}) {
	const store = makeStore();
	const user = userEvent.setup();
	const entry = state ? { pathname: route.split("?")[0], search: route.includes("?") ? "?" + route.split("?")[1] : "", state } : route;
	const result = render(
		<Provider store={store}>
			<MemoryRouter initialEntries={[entry]}>
				{ui}
				<Routes>
					<Route path="*" element={<LocationProbe />} />
				</Routes>
			</MemoryRouter>
		</Provider>,
	);
	return { store, user, ...result };
}
