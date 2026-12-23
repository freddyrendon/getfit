import express from "express";
const router = express.Router();
import Exercise from "../models/Exercise.js";


router.get("/test", (req, res) => res.json({ msg: "This is the exercise route" }));

router.get("/", (req, res) => {
    Exercise.find()
        // .sort({ date: -1 }) // sort newest
        .then(exercise => res.json(exercise))
        .catch(err => res.status(400).json(err));
})

router.get("/:id", (req, res) => {
    // debugger
    Exercise
    .findById(req.params.id)
    .then(exercise => res.json(exercise))
    .catch(err => res.status(400).json(err));
})

router.post('/create', (req, res) => {

    const newExercise = new Exercise({
        difficulty: req.body.difficulty,
        muscle: req.body.muscle,
        typeOfExercise: req.body.typeOfExercise,
        description: req.body.description,
        assisted: req.body.assisted,
        name: req.body.name,
        video_id: req.body.video_id,
        equipment: req.body.equipment

    });
    newExercise.save()
        .then(data => res.json(data))
        .catch(err => console.log(err))
})

// router.get('/:id', (req, res) => {
//     Exercise.findById(req.params.id)
//         .then(exercise => res.json(exercise))
// })

export default router;