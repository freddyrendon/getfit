import { Router } from "express";

import Exercise from "../models/Exercise.js";
import { listQuerySchema, FILTER_VALUES } from "../validation/exercises.js";
import { fieldErrors } from "../validation/errors.js";

const LIST_FIELDS = "slug name primaryMuscles equipment level category images";
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const router = Router();

router.get("/", async (req, res) => {
	const parsed = listQuerySchema.safeParse(req.query);
	if (!parsed.success) return res.status(400).json({ errors: fieldErrors(parsed.error) });
	const { muscle, equipment, level, category, q, page, limit } = parsed.data;

	const filter = {};
	if (muscle) filter.primaryMuscles = muscle;
	if (equipment) filter.equipment = equipment;
	if (level) filter.level = level;
	if (category) filter.category = category;
	if (q) filter.name = { $regex: escapeRegex(q), $options: "i" };

	const [items, total] = await Promise.all([
		Exercise.find(filter, LIST_FIELDS)
			.sort({ name: 1 })
			.skip((page - 1) * limit)
			.limit(limit),
		Exercise.countDocuments(filter),
	]);
	res.json({ items, page, limit, total, totalPages: Math.ceil(total / limit) });
});

router.get("/filters", (req, res) => res.json(FILTER_VALUES));

router.get("/:slug", async (req, res) => {
	const exercise = await Exercise.findOne({ slug: req.params.slug });
	if (!exercise) return res.status(404).json({ error: "Not found" });
	res.json(exercise);
});

export default router;
