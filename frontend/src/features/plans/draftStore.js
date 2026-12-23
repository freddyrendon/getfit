// Unsaved editor work, kept for this browser tab so leaving the editor
// (back swipe, a header link, an expired login) doesn't lose it.
const PREFIX = "getfit:plan-draft:";
const stripKey = (item) => {
	const copy = { ...item };
	delete copy.key;
	return copy;
};
const keyFor = (planId) => PREFIX + (planId ?? "new");

// `base` is the plan's updatedAt (null for a new plan): a draft made against
// an older version of the plan is not restored over newer saved changes.
export function saveDraft(planId, base, draft) {
	try {
		const { title, description, items } = draft;
		sessionStorage.setItem(keyFor(planId), JSON.stringify({ base, title, description, items: items.map(stripKey) }));
	} catch {
		// Storage full or blocked: the beforeunload guard still applies.
	}
}

export function loadDraft(planId, base) {
	try {
		const raw = sessionStorage.getItem(keyFor(planId));
		if (!raw) return null;
		const saved = JSON.parse(raw);
		if (saved.base !== base || typeof saved.title !== "string" || !Array.isArray(saved.items)) return null;
		return { title: saved.title, description: saved.description ?? "", items: saved.items };
	} catch {
		return null;
	}
}

export function clearDraft(planId) {
	try {
		sessionStorage.removeItem(keyFor(planId));
	} catch {
		// ignore
	}
}
