// Only same-site paths are allowed after login ("/exercises", not "//evil.com",
// "https://...", or tricks browsers normalize into those like "/%09/evil.com" or "/\\evil").
// Control characters (browsers strip tabs/newlines from URLs) and backslashes (read as "/").
const isUnsafe = (text) => [...text].some((ch) => ch.charCodeAt(0) < 0x20 || ch.charCodeAt(0) === 0x7f || ch === "\\");
export function safeNext(value) {
	if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return "/";
	let decoded;
	try {
		decoded = decodeURIComponent(value);
	} catch {
		return "/";
	}
	if (isUnsafe(value) || isUnsafe(decoded) || decoded.startsWith("//")) return "/";
	const base = "https://getfit.invalid";
	return new URL(value, base).origin === base ? value : "/";
}

export const withNext = (path, next) => (next && next !== "/" ? `${path}?next=${encodeURIComponent(next)}` : path);

// Turns an RTK Query error into { fields, form } messages for the form.
export function describeAuthError(error) {
	if (!error) return { fields: {}, form: "" };
	if (error.status === "FETCH_ERROR") {
		return { fields: {}, form: "Couldn't reach the server. Check your connection and try again." };
	}
	const body = error.data ?? {};
	if (body.errors) return { fields: body.errors, form: "" };
	return { fields: {}, form: body.error ?? "Something went wrong. Try again." };
}

const USERNAME = /^[A-Za-z0-9_]+$/;

// Same rules as the API, so most mistakes are caught before sending.
export function validateSignup({ username, email, password }) {
	const errors = {};
	const name = username.trim();
	if (!name) errors.username = "Username is required";
	else if (name.length < 3 || name.length > 20) errors.username = "Username must be 3-20 characters";
	else if (!USERNAME.test(name)) errors.username = "Use only letters, numbers and _";
	Object.assign(errors, validateLogin({ email, password }));
	if (!errors.password && password.length < 8) errors.password = "Password must be at least 8 characters";
	else if (!errors.password && password.length > 72) errors.password = "Password must be at most 72 characters";
	return errors;
}

export function validateLogin({ email, password }) {
	const errors = {};
	if (!email.trim()) errors.email = "Email is required";
	else if (!email.includes("@")) errors.email = "Enter a valid email";
	if (!password) errors.password = "Password is required";
	return errors;
}
