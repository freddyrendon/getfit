const SEARCH_URL = "https://www.googleapis.com/youtube/v3/search";
const OEMBED_URL = "https://www.youtube.com/oembed";

export class QuotaExceededError extends Error {
	constructor() {
		super("YouTube API daily quota used up");
		this.name = "QuotaExceededError";
	}
}

const ENTITIES = { "&amp;": "&", "&#39;": "'", "&quot;": '"', "&lt;": "<", "&gt;": ">" };
const decode = (text) => text.replace(/&(amp|#39|quot|lt|gt);/g, (m) => ENTITIES[m]);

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
	if (res.status === 403) {
		const reason = body.error?.errors?.[0]?.reason;
		if (reason === "quotaExceeded" || reason === "dailyLimitExceeded") throw new QuotaExceededError();
	}
	if (!res.ok) throw new Error(`YouTube API error ${res.status}`);
	const first = body.items?.[0];
	if (!first) return null;
	return { youtubeId: first.id.videoId, title: decode(first.snippet.title), channel: decode(first.snippet.channelTitle) };
}

// Free check (no API key): false only when YouTube says the video is gone or private.
export async function videoExists(youtubeId, { fetch = globalThis.fetch } = {}) {
	const url = `${OEMBED_URL}?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${youtubeId}`)}&format=json`;
	const res = await fetch(url);
	if (res.ok) return true;
	if ([400, 401, 403, 404].includes(res.status)) return false;
	throw new Error(`YouTube check failed with ${res.status}`);
}
