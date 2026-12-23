import mongoose from "mongoose";
const Schema = mongoose.Schema;

const ExerciseSchema = new Schema({
    muscle: {
        type: String,
        required: true
    },

    difficulty: {
        type: String,
        required: true
    },

    typeOfExercise: {
        type: String,
        require: true
    },

    description: {
        type: String,
        required: true
    },

    assisted: {
        type: Boolean,
        require: true
    },

    name: {
        type: String,
        require: true
    },

    video_id: {
        type: String, 
        require: true
    },

    equipment: {
        type: String,
        require: true
    },

    date: {
        type: Date,
        default: Date.now
    }
});

const Exercise = mongoose.model('exercises', ExerciseSchema);
export default Exercise;
