const REQUIRED = ["MONGODB_URI", "JWT_SECRET"];

export function loadEnv(env = process.env) {
	for (const name of REQUIRED) {
		if (!env[name]) {
			throw new Error(`Missing required environment variable: ${name}`);
		}
	}
	if (env.NODE_ENV === "production" && (env.JWT_SECRET.length < 32 || env.JWT_SECRET.startsWith("change-me"))) {
		throw new Error("JWT_SECRET must be a random string of at least 32 characters in production");
	}
	return {
		mongodbUri: env.MONGODB_URI,
		jwtSecret: env.JWT_SECRET,
		port: Number(env.PORT) || 5000,
		clientOrigin: env.CLIENT_ORIGIN || "http://localhost:5173",
		nodeEnv: env.NODE_ENV || "development",
	};
}
