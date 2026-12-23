import { Link } from "react-router";

export default function HomePage() {
	return (
		<section>
			<h1>Find the right exercise for every muscle</h1>
			<p>897 exercises with how-to videos, photos and step-by-step form.</p>
			<Link to="/exercises" className="button button-primary">
				Browse all 897 exercises
			</Link>
		</section>
	);
}
