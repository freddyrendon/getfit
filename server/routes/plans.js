import { Router } from "express";
import mongoose from "mongoose";

import Plan from "../models/Plan.js";
import Exercise from "../models/Exercise.js";
import User from "../models/User.js";
import { requireAuth, optionalAuth } from "../middleware/auth.js";
import { planSchema, TITLE_MAX } from "../validation/plans.js";
import { fieldErrors } from "../validation/errors.js";

const notFound = (res) => res.status(404).json({ error: "Not found" });

// The plan if this viewer may see it (owner, or public for reading); otherwise null.
// Someone else's private plan looks exactly like a missing one.
async function findPlan(id, viewerId, { write = false } = {}) {
	if (!mongoose.isValidObjectId(id)) return null;
	const plan = await Plan.findById(id);
	if (!plan) return null;
	if (viewerId && plan.owner.equals(viewerId)) return plan;
	return !write && plan.isPublic ? plan : null;
}

async function exerciseSummaries(slugs) {
	const found = await Exercise.find({ slug: { $in: [...new Set(slugs)] } }, "slug name primaryMuscles category images").lean();
	return new Map(
		found.map((e) => [
			e.slug,
			{ slug: e.slug, name: e.name, image: e.images[0] ?? null, primaryMuscles: e.primaryMuscles, category: e.category },
		]),
	);
}

async function serialize(plan, viewerId) {
	const [summaries, owner] = await Promise.all([
		exerciseSummaries(plan.items.map((i) => i.exercise)),
		User.findById(plan.owner, "username").lean(),
	]);
	return {
		id: plan.id,
		title: plan.title,
		description: plan.description,
		isPublic: plan.isPublic,
		owner: { id: plan.owner.toString(), username: owner?.username ?? "deleted user" },
		isOwner: Boolean(viewerId && plan.owner.equals(viewerId)),
		items: plan.items.map((item) => {
			const { exercise: slug, ...rest } = item.toObject();
			return { ...rest, slug, exercise: summaries.get(slug) ?? null };
		}),
		copiedFrom: plan.copiedFrom?.toString() ?? null,
		createdAt: plan.createdAt,
		updatedAt: plan.updatedAt,
	};
}

// Validates the body and checks every exercise exists. Returns { data } or { errors }.
async function parsePlan(body) {
	const parsed = planSchema.safeParse(body ?? {});
	if (!parsed.success) return { errors: fieldErrors(parsed.error) };
	const known = await exerciseSummaries(parsed.data.items.map((i) => i.exercise));
	const errors = {};
	parsed.data.items.forEach((item, i) => {
		if (!known.has(item.exercise)) errors[`items.${i}.exercise`] = "Unknown exercise";
	});
	return Object.keys(errors).length ? { errors } : { data: parsed.data };
}

export function plansRouter({ jwtSecret }) {
	const router = Router();
	const auth = requireAuth(jwtSecret);

	router.get("/", auth, async (req, res) => {
		const plans = await Plan.find({ owner: req.user.id }).sort({ updatedAt: -1 }).lean();
		const summaries = await exerciseSummaries(plans.flatMap((p) => p.items.slice(0, 3).map((i) => i.exercise)));
		res.json({
			plans: plans.map((p) => ({
				id: p._id.toString(),
				title: p.title,
				description: p.description,
				isPublic: p.isPublic,
				itemCount: p.items.length,
				images: p.items
					.slice(0, 3)
					.map((i) => summaries.get(i.exercise)?.image)
					.filter(Boolean),
				updatedAt: p.updatedAt,
			})),
		});
	});

	router.post("/", auth, async (req, res) => {
		const { data, errors } = await parsePlan(req.body);
		if (errors) return res.status(400).json({ errors });
		const plan = await Plan.create({ ...data, owner: req.user.id });
		res.status(201).json(await serialize(plan, req.user.id));
	});

	router.get("/:id", optionalAuth(jwtSecret), async (req, res) => {
		const plan = await findPlan(req.params.id, req.user?.id);
		if (!plan) return notFound(res);
		res.json(await serialize(plan, req.user?.id));
	});

	router.put("/:id", auth, async (req, res) => {
		const plan = await findPlan(req.params.id, req.user.id, { write: true });
		if (!plan) return notFound(res);
		const { data, errors } = await parsePlan(req.body);
		if (errors) return res.status(400).json({ errors });
		plan.set(data);
		await plan.save();
		res.json(await serialize(plan, req.user.id));
	});

	router.delete("/:id", auth, async (req, res) => {
		const plan = await findPlan(req.params.id, req.user.id, { write: true });
		if (!plan) return notFound(res);
		await plan.deleteOne();
		res.status(204).end();
	});

	router.post("/:id/duplicate", auth, async (req, res) => {
		const original = await findPlan(req.params.id, req.user.id);
		if (!original) return notFound(res);
		const copy = await Plan.create({
			owner: req.user.id,
			title: `Copy of ${original.title}`.slice(0, TITLE_MAX),
			description: original.description,
			items: original.items.map((i) => i.toObject()),
			copiedFrom: original._id,
		});
		res.status(201).json(await serialize(copy, req.user.id));
	});

	return router;
}
