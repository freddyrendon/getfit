import mongoose from "mongoose";

// One exercise in a plan. Exactly one of reps / durationSec is set.
const PlanItemSchema = new mongoose.Schema(
	{
		exercise: { type: String, required: true }, // Exercise slug (stable across re-seeds)
		sets: { type: Number, required: true },
		reps: Number,
		durationSec: Number,
		weight: { type: Number, default: 0 }, // pounds
		restSec: { type: Number, default: 90 },
		notes: { type: String, default: "" },
	},
	{ _id: false },
);

const PlanSchema = new mongoose.Schema(
	{
		owner: { type: mongoose.Schema.Types.ObjectId, ref: "users", required: true, index: true },
		title: { type: String, required: true },
		description: { type: String, default: "" },
		isPublic: { type: Boolean, default: false },
		items: { type: [PlanItemSchema], default: [] },
		copiedFrom: { type: mongoose.Schema.Types.ObjectId, ref: "plans", default: null },
	},
	{ timestamps: true },
);

PlanSchema.index({ owner: 1, updatedAt: -1 });

export default mongoose.model("plans", PlanSchema);
