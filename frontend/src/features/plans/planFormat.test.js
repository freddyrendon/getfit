import { describe, it, expect } from "vitest";

import { formatTarget, formatDuration } from "./planFormat.js";

describe("formatTarget", () => {
	it("shows sets, reps, weight and rest", () => {
		expect(formatTarget({ sets: 3, reps: 10, weight: 135, restSec: 90 })).toBe("3 × 10 · 135 lb · rest 90s");
	});

	it("leaves out zero weight and zero rest", () => {
		expect(formatTarget({ sets: 3, reps: 12, weight: 0, restSec: 0 })).toBe("3 × 12");
	});

	it("shows time for timed exercises", () => {
		expect(formatTarget({ sets: 3, durationSec: 45, weight: 0, restSec: 60 })).toBe("3 × 45s · rest 60s");
		expect(formatTarget({ sets: 1, durationSec: 600, weight: 0, restSec: 0 })).toBe("1 × 10:00");
	});

	it("shows long rests in minutes", () => {
		expect(formatTarget({ sets: 5, reps: 5, weight: 225, restSec: 180 })).toBe("5 × 5 · 225 lb · rest 3:00");
	});
});

describe("formatDuration", () => {
	it.each([
		[45, "45s"],
		[60, "1:00"],
		[90, "1:30"],
		[3600, "60:00"],
	])("%i → %s", (sec, text) => expect(formatDuration(sec)).toBe(text));
});
