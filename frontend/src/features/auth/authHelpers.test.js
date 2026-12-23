import { describe, it, expect } from "vitest";

import { safeNext } from "./authHelpers.js";

describe("safeNext", () => {
	it("keeps same-site paths", () => {
		expect(safeNext("/exercises?muscle=biceps")).toBe("/exercises?muscle=biceps");
	});

	it.each(["//evil.com", "/\\evil.com", "https://evil.com", "/%09/evil.com", "/%0A/evil.com", "/\t/evil.com", "/%5C/evil.com", "", null])(
		"rejects %j",
		(value) => {
			expect(safeNext(value)).toBe("/");
		},
	);
});
