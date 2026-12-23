import { Link, useLocation } from "react-router";

import ExerciseImage from "../ExerciseImage/ExerciseImage.jsx";
import { label } from "../../features/exercises/exerciseParams.js";
import styles from "./ExerciseCard.module.css";

export default function ExerciseCard({ exercise }) {
	const location = useLocation();
	return (
		<Link to={`/exercises/${exercise.slug}`} state={{ from: location.search }} className={styles.card}>
			<ExerciseImage src={exercise.images[0]} alt={exercise.name} />
			<div className={styles.body}>
				<h2 className={styles.name}>{exercise.name}</h2>
				<p className={styles.meta}>
					<span>{label(exercise.primaryMuscles[0])}</span>
					<span className={`${styles.badge} ${styles[exercise.level]}`}>{label(exercise.level)}</span>
				</p>
			</div>
		</Link>
	);
}
