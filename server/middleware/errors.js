export function notFound(req, res) {
	res.status(404).json({ error: "Not found" });
}

const CLIENT_ERRORS = { 413: "Request too large" };

// Express recognizes error handlers by their four parameters.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
	const status = err.status ?? err.statusCode;
	if (status >= 400 && status < 500) {
		return res.status(status).json({ error: CLIENT_ERRORS[status] ?? "Bad request" });
	}
	console.error(err);
	res.status(500).json({ error: "Something went wrong" });
}
