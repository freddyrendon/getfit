import { z } from "zod";

// A missing field gets "<Label> is required"; a wrong type gets the generic message.
const text = (label) =>
	z.string({ error: (issue) => (issue.input === undefined ? `${label} is required` : `${label} must be text`) });

const email = text("Email").trim().toLowerCase().email("Enter a valid email");

export const registerSchema = z.object({
	username: text("Username")
		.trim()
		.min(3, "Username must be 3-20 characters")
		.max(20, "Username must be 3-20 characters")
		.regex(/^[A-Za-z0-9_]+$/, "Use only letters, numbers and _"),
	email,
	password: text("Password").min(8, "Password must be at least 8 characters").max(72, "Password must be at most 72 characters"),
});

export const loginSchema = z.object({
	email,
	password: text("Password").min(1, "Password is required"),
});
