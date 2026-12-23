import mongoose from "mongoose";

const VideoSchema = new mongoose.Schema(
	{ youtubeId: { type: String, required: true }, title: String, channel: String },
	{ _id: false },
);

const ExerciseSchema = new mongoose.Schema(
	{
		slug: { type: String, required: true, unique: true },
		name: { type: String, required: true },
		primaryMuscles: { type: [String], default: [], index: true },
		secondaryMuscles: { type: [String], default: [] },
		equipment: { type: String, default: null },
		level: { type: String, required: true },
		category: { type: String, required: true },
		force: { type: String, default: null },
		mechanic: { type: String, default: null },
		instructions: { type: [String], default: [] },
		images: { type: [String], default: [] },
		video: { type: VideoSchema, default: null },
	},
	{
		toJSON: {
			transform: (doc, ret) => {
				delete ret._id;
				delete ret.__v;
				return ret;
			},
		},
	},
);

ExerciseSchema.index({ name: 1 });

const Exercise = mongoose.model("exercises", ExerciseSchema);
export default Exercise;
