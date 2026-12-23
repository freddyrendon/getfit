import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

// One API slice for the whole app; features add endpoints with api.injectEndpoints.
// credentials: "include" sends the httpOnly login cookie.
export const api = createApi({
	reducerPath: "api",
	baseQuery: fetchBaseQuery({ baseUrl: "/api", credentials: "include" }),
	tagTypes: ["Me"],
	endpoints: () => ({}),
});
