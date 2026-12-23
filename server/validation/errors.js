// Turns a zod error into { field: firstMessage }.
export function fieldErrors(error) {
	const errors = {};
	for (const issue of error.issues) {
		const field = issue.path[0] ?? "form";
		errors[field] ??= issue.message;
	}
	return errors;
}
