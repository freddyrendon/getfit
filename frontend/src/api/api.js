import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

// credentials: "include" sends the httpOnly login cookie.
const rawBaseQuery = fetchBaseQuery({ baseUrl: "/api", credentials: "include" });

// A 401 means the session ended (expired cookie, logged out elsewhere): show the user
// as logged out everywhere. A 401 from /auth/login is just a wrong password.
const baseQuery = async (args, queryApi, extraOptions) => {
	const result = await rawBaseQuery(args, queryApi, extraOptions);
	const url = typeof args === "string" ? args : args.url;
	if (result.error?.status === 401 && url !== "/auth/login") {
		queryApi.dispatch(api.util.upsertQueryData("getMe", undefined, null));
	}
	return result;
};

// One API slice for the whole app; features add endpoints with api.injectEndpoints.
export const api = createApi({
	reducerPath: "api",
	baseQuery,
	tagTypes: ["Me"],
	endpoints: () => ({}),
});
