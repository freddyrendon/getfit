import { describe, it, expect } from "vitest";

import { parseExerciseParams, toApiArgs, toSearchParams } from "./exerciseParams.js";
import { filterFixtures } from "../../test/fixtures.js";

const parse = (query, filters = filterFixtures) => parseExerciseParams(new URLSearchParams(query), filters);

describe("parseExerciseParams", () => {
	it("drops unknown values and bad page numbers", () => {
		expect(parse("muscle=wings&page=abc")).toEqual({ muscle: "", equipment: "", level: "", category: "", q: "", page: 1 });
	});

	it("keeps valid values", () => {
		expect(parse("muscle=biceps&level=beginner&q=curl&page=3")).toMatchObject({ muscle: "biceps", level: "beginner", q: "curl", page: 3 });
	});

	it("rejects page 0, negatives and decimals", () => {
		for (const page of ["0", "-2", "1.5", ""]) expect(parse(`page=${page}`).page).toBe(1);
	});

	it("keeps values as-is before the filter lists have loaded", () => {
		expect(parseExerciseParams(new URLSearchParams("muscle=wings"), undefined).muscle).toBe("wings");
	});
});

describe("toApiArgs / toSearchParams", () => {
	const params = { muscle: "", equipment: "", level: "beginner", category: "", q: "", page: 1 };

	it("leaves out empty values and page 1", () => {
		expect(toApiArgs(params)).toEqual({ level: "beginner" });
		expect(toSearchParams(params).toString()).toBe("level=beginner");
	});

	it("includes later pages", () => {
		expect(toSearchParams({ ...params, page: 2 }).toString()).toBe("level=beginner&page=2");
		expect(toApiArgs({ ...params, page: 2 })).toEqual({ level: "beginner", page: 2 });
	});
});
