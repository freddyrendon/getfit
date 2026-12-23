import { api } from "./api.js";

const setMe = (user) => api.util.upsertQueryData("getMe", undefined, user);

export const authApi = api.injectEndpoints({
	endpoints: (build) => ({
		// The logged-in user, or null when logged out (401 is not an error here).
		getMe: build.query({
			queryFn: async (_arg, _api, _extra, baseQuery) => {
				const result = await baseQuery("/auth/me");
				if (result.error) return result.error.status === 401 ? { data: null } : { error: result.error };
				return { data: result.data.user };
			},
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
			onQueryStarted: async (_arg, { dispatch, queryFulfilled }) => {
				await queryFulfilled.catch(() => {});
				dispatch(setMe(null));
			},
		}),
	}),
});

export const { useGetMeQuery, useLoginMutation, useRegisterMutation, useLogoutMutation } = authApi;
