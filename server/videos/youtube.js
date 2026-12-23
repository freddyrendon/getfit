const SEARCH_URL = "https://www.googleapis.com/youtube/v3/search";
const OEMBED_URL = "https://www.youtube.com/oembed";

export class QuotaExceededError extends Error {
	constructor() {
		super("YouTube API daily quota used up");
		this.name = "QuotaExceededError";
	}
}

const NAMED = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">" };
const decode = (text) =>
	text.replace(/&(#x[0-9a-f]+|#\d+|amp|quot|apos|lt|gt);/gi, (m, code) => {
		if (code[0] !== "#") return NAMED[code.toLowerCase()];
		const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : Number(code.slice(1));
		return Number.isFinite(n) && n <= 0x10ffff ? String.fromCodePoint(n) : m;
	});

// One search costs 100 of the 10,000 free daily quota units.
export async function searchVideo(name, { apiKey, fetch = globalThis.fetch }) {
	const url = new URL(SEARCH_URL);
	url.search = new URLSearchParams({
		part: "snippet",
		type: "video",
		videoEmbeddable: "true",
		videoDuration: "short",
		safeSearch: "strict",
		maxResults: "5",
		q: `${name} exercise proper form`,
		key: apiKey,
	});
	const res = await fetch(url.href);
	const body = await res.json().catch(() => ({}));
	// Out of allowance for now (daily quota or a rate limit): stop and carry on tomorrow.
	if (res.status === 429) throw new QuotaExceededError();
	if (res.status === 403) {
		const reason = body.error?.errors?.[0]?.reason;
		if (["quotaExceeded", "dailyLimitExceeded", "rateLimitExceeded", "userRateLimitExceeded"].includes(reason)) throw new QuotaExceededError();
	}
	if (!res.ok) throw new Error(`YouTube API error ${res.status}`);
	const first = body.items?.[0];
	if (!first) return null;
	return { youtubeId: first.id.videoId, title: decode(first.snippet.title), channel: decode(first.snippet.channelTitle) };
}

// Free check (no API key): false only when YouTube says the video is gone or private.
// 403 is treated as "couldn't check" (YouTube may block a server), never as gone.
export async function videoExists(youtubeId, { fetch = globalThis.fetch } = {}) {
	const url = `${OEMBED_URL}?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${youtubeId}`)}&format=json`;
	const res = await fetch(url);
	if (res.ok) return true;
	if ([400, 401, 404].includes(res.status)) return false;
	throw new Error(`YouTube check failed with ${res.status}`);
}
