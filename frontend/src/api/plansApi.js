import { api } from "./api.js";

const planTags = (id) => [{ type: "Plan", id }, { type: "Plan", id: "LIST" }];

export const plansApi = api.enhanceEndpoints({ addTagTypes: ["Plan"] }).injectEndpoints({
	endpoints: (build) => ({
		getPlans: build.query({
			query: () => "/plans",
			transformResponse: (body) => body.plans,
			providesTags: [{ type: "Plan", id: "LIST" }],
		}),
		getPlan: build.query({
			query: (id) => `/plans/${encodeURIComponent(id)}`,
			providesTags: (_r, _e, id) => [{ type: "Plan", id }],
		}),
		createPlan: build.mutation({
			query: (body) => ({ url: "/plans", method: "POST", body }),
			invalidatesTags: [{ type: "Plan", id: "LIST" }],
		}),
		updatePlan: build.mutation({
			query: ({ id, ...body }) => ({ url: `/plans/${encodeURIComponent(id)}`, method: "PUT", body }),
			// Not on failure: refetching then would replace the editor with an error and lose the edits.
			invalidatesTags: (_r, error, { id }) => (error ? [] : planTags(id)),
		}),
		deletePlan: build.mutation({
			query: (id) => ({ url: `/plans/${encodeURIComponent(id)}`, method: "DELETE" }),
			// Only the list: invalidating the plan itself would refetch it (a 404) while its page is still open.
			invalidatesTags: (_r, error) => (error ? [] : [{ type: "Plan", id: "LIST" }]),
		}),
		duplicatePlan: build.mutation({
			query: (id) => ({ url: `/plans/${encodeURIComponent(id)}/duplicate`, method: "POST" }),
			invalidatesTags: [{ type: "Plan", id: "LIST" }],
		}),
	}),
});

export const {
	useGetPlansQuery,
	useGetPlanQuery,
	useLazyGetPlanQuery,
	useCreatePlanMutation,
	useUpdatePlanMutation,
	useDeletePlanMutation,
	useDuplicatePlanMutation,
} = plansApi;
