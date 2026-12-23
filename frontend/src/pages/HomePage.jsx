import { useEffect } from "react";
import { Link, useNavigate } from "react-router";

import BodyDiagram from "../components/BodyDiagram/BodyDiagram.jsx";
import styles from "./HomePage.module.css";

export default function HomePage() {
	const navigate = useNavigate();

	useEffect(() => {
		document.title = "GetFit · Find the right exercise for every muscle";
	}, []);

	return (
		<section className={styles.home}>
			<div className={styles.intro}>
				<h1>Find the right exercise for every muscle</h1>
				<p>Tap a muscle to see its exercises: 897 moves with how-to videos, photos and step-by-step form.</p>
				<Link to="/exercises" className="button button-primary">
					Browse all 897 exercises
				</Link>
			</div>
			<BodyDiagram onSelect={(muscle) => navigate(`/exercises?muscle=${encodeURIComponent(muscle)}`)} />
		</section>
	);
}
