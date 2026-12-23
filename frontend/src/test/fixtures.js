// Real records from server/data/exercises.json, shaped like the API returns them.
// The third exercise has no photos; the first has a video.
export const filterFixtures = {
	"muscles": [
		"abdominals",
		"abductors",
		"adductors",
		"biceps",
		"calves",
		"chest",
		"forearms",
		"glutes",
		"hamstrings",
		"lats",
		"lower back",
		"middle back",
		"neck",
		"quadriceps",
		"shoulders",
		"traps",
		"triceps"
	],
	"equipment": [
		"bands",
		"barbell",
		"body only",
		"cable",
		"dumbbell",
		"e-z curl bar",
		"exercise ball",
		"foam roll",
		"kettlebells",
		"machine",
		"medicine ball",
		"other"
	],
	"levels": [
		"beginner",
		"expert",
		"intermediate"
	],
	"categories": [
		"cardio",
		"olympic weightlifting",
		"plyometrics",
		"powerlifting",
		"strength",
		"stretching",
		"strongman"
	]
};

export const exerciseDetails = [
	{
		"slug": "Barbell_Curl",
		"name": "Barbell Curl",
		"primaryMuscles": [
			"biceps"
		],
		"secondaryMuscles": [
			"forearms"
		],
		"equipment": "barbell",
		"level": "beginner",
		"category": "strength",
		"force": "pull",
		"mechanic": "isolation",
		"instructions": [
			"Stand up with your torso upright while holding a barbell at a shoulder-width grip. The palm of your hands should be facing forward and the elbows should be close to the torso. This will be your starting position.",
			"While holding the upper arms stationary, curl the weights forward while contracting the biceps as you breathe out. Tip: Only the forearms should move.",
			"Continue the movement until your biceps are fully contracted and the bar is at shoulder level. Hold the contracted position for a second and squeeze the biceps hard.",
			"Slowly begin to bring the bar back to starting position as your breathe in.",
			"Repeat for the recommended amount of repetitions."
		],
		"images": [
			"https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Barbell_Curl/0.jpg",
			"https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Barbell_Curl/1.jpg"
		],
		"video": {
			"youtubeId": "curlVid0001",
			"title": "How to do a barbell curl",
			"channel": "Form Coach"
		}
	},
	{
		"slug": "Barbell_Bench_Press_-_Medium_Grip",
		"name": "Barbell Bench Press - Medium Grip",
		"primaryMuscles": [
			"chest"
		],
		"secondaryMuscles": [
			"shoulders",
			"triceps"
		],
		"equipment": "barbell",
		"level": "beginner",
		"category": "strength",
		"force": "push",
		"mechanic": "compound",
		"instructions": [
			"Lie back on a flat bench. Using a medium width grip (a grip that creates a 90-degree angle in the middle of the movement between the forearms and the upper arms), lift the bar from the rack and hold it straight over you with your arms locked. This will be your starting position.",
			"From the starting position, breathe in and begin coming down slowly until the bar touches your middle chest.",
			"After a brief pause, push the bar back to the starting position as you breathe out. Focus on pushing the bar using your chest muscles. Lock your arms and squeeze your chest in the contracted position at the top of the motion, hold for a second and then start coming down slowly again. Tip: Ideally, lowering the weight should take about twice as long as raising it.",
			"Repeat the movement for the prescribed amount of repetitions.",
			"When you are done, place the bar back in the rack."
		],
		"images": [
			"https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Barbell_Bench_Press_-_Medium_Grip/0.jpg",
			"https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Barbell_Bench_Press_-_Medium_Grip/1.jpg"
		],
		"video": null
	},
	{
		"slug": "Aqua_Jogging",
		"name": "Aqua Jogging",
		"primaryMuscles": [
			"quadriceps"
		],
		"secondaryMuscles": [
			"hamstrings",
			"calves"
		],
		"equipment": "other",
		"level": "beginner",
		"category": "cardio",
		"force": "push",
		"mechanic": "compound",
		"instructions": [
			"Wearing a flotation belt if needed, position yourself upright in deep water so your feet do not touch the bottom. Drive your knees up and pump your arms as if running, without any actual ground contact.",
			"Maintain an upright posture and a steady cadence, using the water's resistance in place of impact. This makes aqua jogging a popular low-impact option for injury rehabilitation and cross-training.",
			"A 150 lb person will burn about 300 calories aqua jogging at a moderate effort for 30 minutes, with far less joint stress than running on land."
		],
		"images": [],
		"video": null
	}
];

const LIST_FIELDS = ["slug", "name", "primaryMuscles", "equipment", "level", "category", "images"];
export const exerciseFixtures = exerciseDetails.map((e) => Object.fromEntries(LIST_FIELDS.map((k) => [k, e[k]])));

export const listPage = (items = exerciseFixtures, { page = 1, limit = 24, total = items.length } = {}) => ({
	items,
	page,
	limit,
	total,
	totalPages: Math.ceil(total / limit),
});

export const userFixture = { id: "6b2b178d13d82d2a0c5b9980", username: "freddy", email: "freddy@example.com" };
