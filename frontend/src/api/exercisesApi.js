import { api } from "./api.js";

export const exercisesApi = api.injectEndpoints({
	endpoints: (build) => ({
		getExercises: build.query({ query: (args) => ({ url: "/exercises", params: args }) }),
		getExerciseFilters: build.query({ query: () => "/exercises/filters" }),
		getExercise: build.query({ query: (slug) => `/exercises/${encodeURIComponent(slug)}` }),
	}),
});

export const { useGetExercisesQuery, useGetExerciseFiltersQuery, useGetExerciseQuery } = exercisesApi;
