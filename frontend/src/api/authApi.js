import { api } from "./api.js";

const setMe = (user) => api.util.upsertQueryData("getMe", undefined, user);

export const authApi = api.injectEndpoints({
	endpoints: (build) => ({
		// The logged-in user, or null when logged out.
		getMe: build.query({
			query: () => "/auth/session",
			transformResponse: (body) => body.user ?? null,
			providesTags: ["Me"],
		}),
		login: build.mutation({
			query: (body) => ({ url: "/auth/login", method: "POST", body }),
			onQueryStarted: async (_arg, { dispatch, queryFulfilled }) => {
				const { data } = await queryFulfilled.catch(() => ({}));
				if (data) dispatch(setMe(data.user));
			},
		}),
		register: build.mutation({
			query: (body) => ({ url: "/auth/register", method: "POST", body }),
			onQueryStarted: async (_arg, { dispatch, queryFulfilled }) => {
				const { data } = await queryFulfilled.catch(() => ({}));
				if (data) dispatch(setMe(data.user));
			},
		}),
		logout: build.mutation({
			query: () => ({ url: "/auth/logout", method: "POST" }),
			// Only show "logged out" once the server has cleared the cookie.
			onQueryStarted: async (_arg, { dispatch, queryFulfilled }) => {
				const ok = await queryFulfilled.then(() => true, () => false);
				if (ok) dispatch(setMe(null));
			},
		}),
	}),
});

export const { useGetMeQuery, useLoginMutation, useRegisterMutation, useLogoutMutation } = authApi;
