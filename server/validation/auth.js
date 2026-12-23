import { z } from "zod";

const email = z.string().trim().toLowerCase().email("Enter a valid email");

export const registerSchema = z.object({
	username: z
		.string()
		.trim()
		.min(3, "Username must be 3-20 characters")
		.max(20, "Username must be 3-20 characters")
		.regex(/^[A-Za-z0-9_]+$/, "Use only letters, numbers and _"),
	email,
	password: z.string().min(8, "Password must be at least 8 characters").max(72, "Password must be at most 72 characters"),
});

export const loginSchema = z.object({
	email,
	password: z.string().min(1, "Password is required"),
});

// Turns a zod error into { field: firstMessage }.
export function fieldErrors(error) {
	const errors = {};
	for (const issue of error.issues) {
		const field = issue.path[0] ?? "form";
		errors[field] ??= issue.message;
	}
	return errors;
}
