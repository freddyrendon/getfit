import { useEffect } from "react";
import { Link } from "react-router";

import { useGetPlansQuery } from "../api/plansApi.js";
import StatusMessage from "../components/StatusMessage/StatusMessage.jsx";
import { exerciseCount } from "../features/plans/planFormat.js";
import styles from "./PlansPage.module.css";

export default function PlansPage() {
	const { data: plans, isLoading, isError, refetch } = useGetPlansQuery();

	useEffect(() => {
		document.title = "My plans · GetFit";
	}, []);

	return (
		<section>
			<div className={styles.head}>
				<h1>My plans</h1>
				{plans?.length > 0 && (
					<Link to="/plans/new" className="button button-primary">
						New plan
					</Link>
				)}
			</div>

			{isLoading ? (
				<StatusMessage kind="loading" title="Loading your plans…" />
			) : isError ? (
				<StatusMessage kind="error" title="Couldn't load your plans." onRetry={refetch} />
			) : plans.length === 0 ? (
				<StatusMessage kind="empty" title="No plans yet">
					<p>Put your favorite exercises together with sets, reps and weight.</p>
					<Link to="/plans/new" className="button button-primary">
						Create your first plan
					</Link>
				</StatusMessage>
			) : (
				<ul className={styles.list}>
					{plans.map((plan) => (
						<li key={plan.id}>
							<Link to={`/plans/${plan.id}`} className={styles.card}>
								<div className={styles.thumbs} aria-hidden="true">
									{plan.images.map((src) => (
										<img key={src} src={src} alt="" loading="lazy" />
									))}
								</div>
								<div className={styles.body}>
									<h2>{plan.title}</h2>
									<p className={styles.count}>{exerciseCount(plan.itemCount)}</p>
									{plan.description && <p className={styles.description}>{plan.description}</p>}
								</div>
							</Link>
						</li>
					))}
				</ul>
			)}
		</section>
	);
}
