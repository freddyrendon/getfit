import jwt from "jsonwebtoken";

export const TOKEN_COOKIE = "token";

function readUser(req, jwtSecret) {
	const token = req.cookies?.[TOKEN_COOKIE];
	if (!token) return null;
	try {
		const { id, username } = jwt.verify(token, jwtSecret);
		return { id, username };
	} catch {
		return null;
	}
}

export function requireAuth(jwtSecret) {
	return (req, res, next) => {
		req.user = readUser(req, jwtSecret);
		if (!req.user) return res.status(401).json({ error: "Not logged in" });
		next();
	};
}

export function optionalAuth(jwtSecret) {
	return (req, res, next) => {
		req.user = readUser(req, jwtSecret);
		next();
	};
}
