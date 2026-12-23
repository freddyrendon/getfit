import { Link } from "react-router";

export default function NotFoundPage() {
	return (
		<section>
			<h1>Page not found</h1>
			<p>That page doesn't exist. It may have moved.</p>
			<Link to="/" className="button">
				Back to home
			</Link>
		</section>
	);
}
