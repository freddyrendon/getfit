// The editor works on a "draft": the plan plus a stable key per row for React.

const TIMED_CATEGORIES = new Set(["cardio", "stretching"]);
let nextKey = 0;
const key = () => `item-${++nextKey}`;

// An exercise from the list API → the summary shape plans use.
export const summaryOf = (e) => ({
	slug: e.slug,
	name: e.name,
	image: e.images?.[0] ?? e.image ?? null,
	primaryMuscles: e.primaryMuscles,
	category: e.category,
});

export function newItem(exercise) {
	const base = { key: key(), slug: exercise.slug, exercise, sets: 3, weight: 0, restSec: 90, notes: "" };
	return TIMED_CATEGORIES.has(exercise.category) ? { ...base, durationSec: 60 } : { ...base, reps: 10 };
}

export const emptyDraft = () => ({ title: "", description: "", items: [] });

export function fromPlan(plan) {
	return {
		title: plan.title,
		description: plan.description,
		items: plan.items.map(({ slug, exercise, sets, reps, durationSec, weight, restSec, notes }) => ({
			key: key(),
			slug,
			exercise,
			sets,
			...(durationSec !== undefined ? { durationSec } : { reps }),
			weight,
			restSec,
			notes,
		})),
	};
}

export function toPayload(draft) {
	return {
		title: draft.title.trim(),
		description: draft.description.trim(),
		items: draft.items.map((i) => ({
			exercise: i.slug,
			sets: i.sets,
			...(i.durationSec !== undefined ? { durationSec: i.durationSec } : { reps: i.reps }),
			weight: i.weight,
			restSec: i.restSec,
			notes: i.notes.trim(),
		})),
	};
}

export function moveItem(items, from, to) {
	if (to < 0 || to >= items.length) return items;
	const copy = [...items];
	const [moved] = copy.splice(from, 1);
	copy.splice(to, 0, moved);
	return copy;
}

export function validateDraft(draft) {
	return draft.title.trim() ? {} : { title: "Give the plan a name" };
}

// Items restored from storage get fresh React keys.
export const withKeys = (items) => items.map((item) => ({ ...item, key: key() }));
