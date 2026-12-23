// Turns a zod error into { "field.path": firstMessage }, e.g. { "items.2.reps": "..." }.
export function fieldErrors(error) {
	const errors = {};
	for (const issue of error.issues) {
		const field = issue.path.length ? issue.path.join(".") : "form";
		errors[field] ??= issue.message;
	}
	return errors;
}
