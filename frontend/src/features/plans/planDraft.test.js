import { describe, it, expect } from "vitest";

import { newItem, moveItem, toPayload, validateDraft, fromPlan, summaryOf } from "./planDraft.js";
import { exerciseFixtures, planDetail } from "../../test/fixtures.js";

const [curl, , aqua] = exerciseFixtures;

describe("planDraft", () => {
	it("summarizes a list exercise", () => {
		expect(summaryOf(curl)).toEqual({ slug: "Barbell_Curl", name: "Barbell Curl", image: curl.images[0], primaryMuscles: ["biceps"], category: "strength" });
	});

	it("starts strength exercises with reps and cardio with time", () => {
		expect(newItem(summaryOf(curl))).toMatchObject({ slug: "Barbell_Curl", sets: 3, reps: 10, weight: 0, restSec: 90, notes: "" });
		const timed = newItem(summaryOf(aqua));
		expect(timed).toMatchObject({ sets: 3, durationSec: 60 });
		expect(timed).not.toHaveProperty("reps");
		expect(newItem(summaryOf(curl)).key).not.toBe(newItem(summaryOf(curl)).key);
	});

	it("moves items and ignores moves off the ends", () => {
		expect(moveItem(["a", "b", "c"], 2, 1)).toEqual(["a", "c", "b"]);
		expect(moveItem(["a", "b"], 0, -1)).toEqual(["a", "b"]);
		expect(moveItem(["a", "b"], 1, 2)).toEqual(["a", "b"]);
	});

	it("builds the API payload", () => {
		const draft = { title: "  Legs ", description: " heavy ", items: [newItem(summaryOf(curl)), newItem(summaryOf(aqua))] };
		expect(toPayload(draft)).toEqual({
			title: "Legs",
			description: "heavy",
			items: [
				{ exercise: "Barbell_Curl", sets: 3, reps: 10, weight: 0, restSec: 90, notes: "" },
				{ exercise: "Aqua_Jogging", sets: 3, durationSec: 60, weight: 0, restSec: 90, notes: "" },
			],
		});
	});

	it("loads an existing plan, keeping missing exercises", () => {
		const draft = fromPlan(planDetail);
		expect(draft.title).toBe("Push day");
		expect(draft.items).toHaveLength(4);
		expect(draft.items[3]).toMatchObject({ slug: "Old_Exercise", exercise: null, reps: 8 });
		expect(toPayload(draft).items[2]).toEqual({ exercise: "Aqua_Jogging", sets: 1, durationSec: 600, weight: 0, restSec: 60, notes: "" });
	});

	it("requires a name", () => {
		expect(validateDraft({ title: "  ", items: [] })).toEqual({ title: "Give the plan a name" });
		expect(validateDraft({ title: "Legs", items: [] })).toEqual({});
	});
});
