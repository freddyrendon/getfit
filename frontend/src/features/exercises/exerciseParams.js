// The exercise filters live in the URL (?muscle=biceps&page=2) so every view can be
// shared and survives a reload. These helpers read and write that query string.

export const FILTER_KEYS = ["muscle", "equipment", "level", "category"];
const FILTER_LISTS = { muscle: "muscles", equipment: "equipment", level: "levels", category: "categories" };

export const EMPTY_PARAMS = { muscle: "", equipment: "", level: "", category: "", q: "", page: 1 };

// Values not in `filters` are dropped; before the lists load (`filters` undefined) they're kept.
export function parseExerciseParams(searchParams, filters) {
	const params = { ...EMPTY_PARAMS };
	for (const key of FILTER_KEYS) {
		const value = searchParams.get(key) ?? "";
		params[key] = !filters || filters[FILTER_LISTS[key]].includes(value) ? value : "";
	}
	params.q = (searchParams.get("q") ?? "").slice(0, 100);
	const page = searchParams.get("page");
	params.page = /^[1-9]\d{0,5}$/.test(page ?? "") ? Number(page) : 1;
	return params;
}

function nonEmpty(params) {
	const out = {};
	for (const key of [...FILTER_KEYS, "q"]) if (params[key]) out[key] = params[key];
	if (params.page > 1) out.page = params.page;
	return out;
}

export const toApiArgs = (params) => nonEmpty(params);

export const toSearchParams = (params) =>
	new URLSearchParams(Object.entries(nonEmpty(params)).map(([k, v]) => [k, String(v)]));

export const hasFilters = (params) => FILTER_KEYS.some((k) => params[k]) || Boolean(params.q);

export const label = (value) => (value ? value[0].toUpperCase() + value.slice(1) : "");
