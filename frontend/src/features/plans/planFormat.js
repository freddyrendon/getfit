// "45s" under a minute, otherwise "1:30".
export function formatDuration(sec) {
	if (sec < 60) return `${sec}s`;
	return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
}

// Rests are usually said in seconds up to 2 minutes ("rest 90s"), then minutes ("rest 3:00").
export const formatRest = (sec) => (sec <= 120 ? `${sec}s` : formatDuration(sec));

// "3 × 10 · 135 lb · rest 90s"; zero weight and zero rest are left out.
export function formatTarget(item) {
	const amount = item.durationSec !== undefined ? formatDuration(item.durationSec) : item.reps;
	const parts = [`${item.sets} × ${amount}`];
	if (item.weight > 0) parts.push(`${item.weight} lb`);
	if (item.restSec > 0) parts.push(`rest ${formatRest(item.restSec)}`);
	return parts.join(" · ");
}

export const exerciseCount = (n) => `${n} ${n === 1 ? "exercise" : "exercises"}`;
