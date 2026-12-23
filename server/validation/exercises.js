import { readFileSync } from "node:fs";
import { z } from "zod";

// Allowed filter values come from the dataset itself.
const raw = JSON.parse(readFileSync(new URL("../data/exercises.json", import.meta.url), "utf8"));
const values = (pick) => [...new Set(raw.flatMap(pick).filter(Boolean))].sort();

export const FILTER_VALUES = {
	muscles: values((r) => r.primaryMuscles),
	equipment: values((r) => [r.equipment]),
	levels: values((r) => [r.level]),
	categories: values((r) => [r.category]),
};

// An empty param (e.g. from a form's "Any" option) means "not set".
const emptyAsUnset = (schema) => z.preprocess((v) => (v === "" ? undefined : v), schema);

const oneOf = (allowed, label) =>
	emptyAsUnset(
		z
			.string()
			.refine((v) => allowed.includes(v), { message: `Unknown ${label}` })
			.optional(),
	);

const positiveInt = (label) =>
	z
		.string()
		.regex(/^\d+$/, `${label} must be a whole number`)
		.transform(Number);

export const listQuerySchema = z.object({
	muscle: oneOf(FILTER_VALUES.muscles, "muscle"),
	equipment: oneOf(FILTER_VALUES.equipment, "equipment"),
	level: oneOf(FILTER_VALUES.levels, "level"),
	category: oneOf(FILTER_VALUES.categories, "category"),
	q: emptyAsUnset(z.string().trim().max(100).optional()),
	page: positiveInt("page").pipe(z.number().min(1, "page must be at least 1")).default(1),
	limit: positiveInt("limit").pipe(z.number().min(1, "limit must be 1-100").max(100, "limit must be 1-100")).default(24),
});
