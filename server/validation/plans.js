import { z } from "zod";

const int = (min, max, message) => z.number({ error: message }).int(message).min(min, message).max(max, message);

export const MAX_ITEMS = 40;
export const TITLE_MAX = 80;

const itemSchema = z
	.object({
		exercise: z.string({ error: "Choose an exercise" }).min(1, "Choose an exercise"),
		sets: int(1, 20, "Sets must be 1-20"),
		reps: int(1, 100, "Reps must be 1-100").optional(),
		durationSec: int(5, 3600, "Time must be 5-3600 seconds").optional(),
		weight: z
			.number({ error: "Weight must be 0-2000 lb" })
			.min(0, "Weight must be 0-2000 lb")
			.max(2000, "Weight must be 0-2000 lb")
			.refine((w) => Number.isInteger(w * 2), "Weight must be in steps of 0.5 lb")
			.default(0),
		restSec: int(0, 600, "Rest must be 0-600 seconds").default(90),
		notes: z.string().trim().max(200, "Notes must be 200 characters or fewer").default(""),
	})
	.superRefine((item, ctx) => {
		const hasReps = item.reps !== undefined;
		const hasTime = item.durationSec !== undefined;
		if (hasReps && hasTime) ctx.addIssue({ code: "custom", message: "Choose reps or time, not both" });
		if (!hasReps && !hasTime) ctx.addIssue({ code: "custom", message: "Set reps or time" });
	});

// Unknown keys (owner, isPublic, copiedFrom...) are dropped: the client can't set them.
export const planSchema = z.object({
	title: z
		.string({ error: "Give the plan a name" })
		.trim()
		.min(1, "Give the plan a name")
		.max(TITLE_MAX, `Name must be ${TITLE_MAX} characters or fewer`),
	description: z.string().trim().max(500, "Description must be 500 characters or fewer").default(""),
	items: z.array(itemSchema).max(MAX_ITEMS, `A plan can have up to ${MAX_ITEMS} exercises`).default([]),
});
