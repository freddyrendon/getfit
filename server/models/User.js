import mongoose from "mongoose";

const UserSchema = new mongoose.Schema(
	{
		username: { type: String, required: true, trim: true },
		// Lowercased copy so "Freddy" and "freddy" can't both exist.
		usernameLower: { type: String, required: true, unique: true },
		email: { type: String, required: true, unique: true, lowercase: true, trim: true },
		passwordHash: { type: String, required: true },
	},
	{
		timestamps: true,
		toJSON: {
			transform: (doc, ret) => ({ id: ret._id.toString(), username: ret.username, email: ret.email }),
		},
	},
);

UserSchema.pre("validate", function () {
	if (this.username) this.usernameLower = this.username.toLowerCase();
});

const User = mongoose.model("users", UserSchema);
export default User;
