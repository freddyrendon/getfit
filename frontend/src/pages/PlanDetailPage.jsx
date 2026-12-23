import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import { useDeletePlanMutation, useDuplicatePlanMutation, useGetPlanQuery } from "../api/plansApi.js";
import ConfirmButton from "../components/ConfirmButton/ConfirmButton.jsx";
import ExerciseImage from "../components/ExerciseImage/ExerciseImage.jsx";
import StatusMessage from "../components/StatusMessage/StatusMessage.jsx";
import { exerciseCount, formatTarget } from "../features/plans/planFormat.js";
import styles from "./PlanDetailPage.module.css";

export default function PlanDetailPage() {
	const { id } = useParams();
	const navigate = useNavigate();
	const { currentData: plan, error, isFetching, refetch } = useGetPlanQuery(id);
	const [deletePlan, { isLoading: deleting }] = useDeletePlanMutation();
	const [duplicatePlan, { isLoading: duplicating }] = useDuplicatePlanMutation();
	const [actionError, setActionError] = useState("");

	useEffect(() => {
		document.title = `${plan?.title ?? "Plan"} · GetFit`;
	}, [plan]);

	if (!plan && isFetching) return <StatusMessage kind="loading" title="Loading plan…" />;
	if (error?.status === 404) {
		return (
			<StatusMessage kind="empty" title="We couldn't find that plan.">
				<Link to="/plans" className="button">
					My plans
				</Link>
			</StatusMessage>
		);
	}
	if (error || !plan) return <StatusMessage kind="error" title="Couldn't load this plan." onRetry={refetch} />;

	async function remove() {
		setActionError("");
		try {
			await deletePlan(plan.id).unwrap();
			navigate("/plans", { replace: true });
		} catch {
			setActionError("Couldn't delete the plan. Try again.");
		}
	}

	async function duplicate() {
		setActionError("");
		try {
			const copy = await duplicatePlan(plan.id).unwrap();
			navigate(`/plans/${copy.id}`);
		} catch {
			setActionError("Couldn't duplicate the plan. Try again.");
		}
	}

	return (
		<article>
			{plan.isOwner && (
				<Link to="/plans" className={styles.back}>
					← My plans
				</Link>
			)}
			<h1>{plan.title}</h1>
			<p className={styles.meta}>
				{exerciseCount(plan.items.length)}
				{!plan.isOwner && (
					<>
						{" · "}
						<span>by {plan.owner.username}</span>
					</>
				)}
			</p>
			{plan.description && <p className={styles.description}>{plan.description}</p>}

			<div className={styles.actions}>
				{plan.isOwner && (
					<Link to={`/plans/${plan.id}/edit`} className="button button-primary">
						Edit
					</Link>
				)}
				<button type="button" className="button" onClick={duplicate} disabled={duplicating}>
					Duplicate
				</button>
				{plan.isOwner && (
					<ConfirmButton confirmLabel="Tap again to delete" onConfirm={remove} disabled={deleting}>
						Delete
					</ConfirmButton>
				)}
			</div>
			{actionError && (
				<p role="alert" className={styles.error}>
					{actionError}
				</p>
			)}

			{plan.items.length === 0 ? (
				<StatusMessage kind="empty" title="No exercises in this plan yet.">
					{plan.isOwner && (
						<Link to={`/plans/${plan.id}/edit`} className="button">
							Add exercises
						</Link>
					)}
				</StatusMessage>
			) : (
				<ol className={styles.items} aria-label="Exercises">
					{plan.items.map((item, i) => (
						<li key={i} className={styles.item}>
							<span className={styles.number} aria-hidden="true">
								{i + 1}
							</span>
							<div className={styles.thumb}>
								<ExerciseImage src={item.exercise?.image} alt="" />
							</div>
							<div className={styles.info}>
								{item.exercise ? (
									<Link to={`/exercises/${item.exercise.slug}`} className={styles.name}>
										{item.exercise.name}
									</Link>
								) : (
									<span className={styles.missing}>Exercise no longer available</span>
								)}
								<p className={styles.target}>{formatTarget(item)}</p>
								{item.notes && <p className={styles.notes}>{item.notes}</p>}
							</div>
						</li>
					))}
				</ol>
			)}
		</article>
	);
}
