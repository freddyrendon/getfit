import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router";

import { useGetExerciseQuery } from "../api/exercisesApi.js";
import AddToPlan from "../components/AddToPlan/AddToPlan.jsx";
import ExerciseImage from "../components/ExerciseImage/ExerciseImage.jsx";
import ExerciseVideo from "../components/ExerciseVideo/ExerciseVideo.jsx";
import StatusMessage from "../components/StatusMessage/StatusMessage.jsx";
import { label } from "../features/exercises/exerciseParams.js";
import styles from "./ExerciseDetailPage.module.css";

function MuscleLinks({ title, muscles }) {
	if (!muscles?.length) return null;
	return (
		<div className={styles.muscles}>
			<h2>{title}</h2>
			<ul>
				{muscles.map((m) => (
					<li key={m}>
						<Link to={`/exercises?muscle=${encodeURIComponent(m)}`} className={styles.chip}>
							{label(m)}
						</Link>
					</li>
				))}
			</ul>
		</div>
	);
}

function Photos({ images, name }) {
	const [shown, setShown] = useState(0);
	const positions = ["Start", "Finish"];
	return (
		<div className={styles.photos}>
			<ExerciseImage
				src={images[shown]}
				alt={images.length > 1 ? `${name}, ${positions[shown].toLowerCase()} position` : name}
			/>
			{images.length > 1 && (
				<div className={styles.toggle} role="group" aria-label="Photo">
					{positions.slice(0, images.length).map((text, i) => (
						<button key={text} type="button" className="button" aria-pressed={shown === i} onClick={() => setShown(i)}>
							{text}
						</button>
					))}
				</div>
			)}
		</div>
	);
}

export default function ExerciseDetailPage() {
	const { slug } = useParams();
	const location = useLocation();
	const { data: exercise, error, isLoading, refetch } = useGetExerciseQuery(slug);
	const from = typeof location.state?.from === "string" && location.state.from.startsWith("?") ? location.state.from : "";

	useEffect(() => {
		if (exercise) document.title = `${exercise.name} · GetFit`;
	}, [exercise]);

	const back = (
		<Link to={`/exercises${from}`} className={styles.back}>
			← All exercises
		</Link>
	);

	if (isLoading) return <StatusMessage kind="loading" title="Loading exercise…" />;
	if (error?.status === 404) {
		return (
			<StatusMessage kind="empty" title="We couldn't find that exercise.">
				{back}
			</StatusMessage>
		);
	}
	if (error || !exercise) {
		return <StatusMessage kind="error" title="Couldn't load this exercise." onRetry={refetch} />;
	}

	return (
		<article className={styles.page}>
			{back}
			<h1>{exercise.name}</h1>
			<ul className={styles.badges} aria-label="Details">
				<li className={styles[exercise.level]}>{label(exercise.level)}</li>
				{exercise.equipment && <li>{label(exercise.equipment)}</li>}
				<li>{label(exercise.category)}</li>
			</ul>

			<AddToPlan exercise={exercise} />

			<div className={styles.layout}>
				<div className={styles.media}>
					<ExerciseVideo video={exercise.video} name={exercise.name} />
					<Photos key={exercise.slug} images={exercise.images} name={exercise.name} />
				</div>
				<div className={styles.info}>
					<MuscleLinks title="Primary muscles" muscles={exercise.primaryMuscles} />
					<MuscleLinks title="Secondary muscles" muscles={exercise.secondaryMuscles} />
					<h2 id="how-to">How to do it</h2>
					<ol className={styles.steps} aria-labelledby="how-to">
						{exercise.instructions.map((step, i) => (
							<li key={i}>{step}</li>
						))}
					</ol>
				</div>
			</div>
		</article>
	);
}
