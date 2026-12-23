import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";

import { useGetMeQuery } from "../../api/authApi.js";
import { useGetPlansQuery, useLazyGetPlanQuery, useUpdatePlanMutation } from "../../api/plansApi.js";
import { withNext } from "../../features/auth/authHelpers.js";
import { fromPlan, newItem, summaryOf, toPayload } from "../../features/plans/planDraft.js";
import styles from "./AddToPlan.module.css";

const MAX_ITEMS = 40;

function PlanMenu({ exercise }) {
	const navigate = useNavigate();
	const plans = useGetPlansQuery();
	const [loadPlan] = useLazyGetPlanQuery();
	const [updatePlan] = useUpdatePlanMutation();
	const [busy, setBusy] = useState("");
	const [result, setResult] = useState(null);
	const summary = summaryOf(exercise);

	async function addTo(plan) {
		setBusy(plan.id);
		setResult(null);
		try {
			// Load the latest version so nothing added elsewhere is lost.
			const full = await loadPlan(plan.id).unwrap();
			const draft = fromPlan(full);
			draft.items.push(newItem(summary));
			await updatePlan({ id: plan.id, ...toPayload(draft) }).unwrap();
			setResult({ ok: true, plan });
		} catch (error) {
			const fields = Object.keys(error?.data?.errors ?? {});
			const removed = error?.status === 400 && fields.some((f) => /^items\.\d+\.exercise$/.test(f));
			setResult({ ok: false, plan, removed });
		} finally {
			setBusy("");
		}
	}

	return (
		<div className={styles.menu} role="group" aria-label="Your plans">
			{plans.isLoading && <p className={styles.note}>Loading your plans…</p>}
			{plans.isError && <p className={styles.note}>Couldn't load your plans.</p>}
			{plans.data?.map((plan) => {
				const full = plan.itemCount >= MAX_ITEMS;
				return (
					<button key={plan.id} type="button" className={styles.option} disabled={full || Boolean(busy)} onClick={() => addTo(plan)}>
						{plan.title}
						{full && " (full)"}
						{busy === plan.id && " …"}
					</button>
				);
			})}
			<button
				type="button"
				className={`${styles.option} ${styles.new}`}
				onClick={() => navigate("/plans/new", { state: { addExercise: summary } })}
			>
				New plan with this exercise
			</button>
			{result?.ok && (
				<p role="status" className={styles.ok}>
					Added to {result.plan.title}.{" "}
					<Link to={`/plans/${result.plan.id}`}>View plan</Link>
				</p>
			)}
			{result && !result.ok && (
				<p role="alert" className={styles.error}>
					{result.removed ? (
						<>
							{result.plan.title} has an exercise that's no longer available. Remove it, then try again.{" "}
							<Link to={`/plans/${result.plan.id}/edit`}>Edit plan</Link>
						</>
					) : (
						<>Couldn't add to {result.plan.title}. Try again.</>
					)}
				</p>
			)}
		</div>
	);
}

export default function AddToPlan({ exercise }) {
	const { data: me, isLoading } = useGetMeQuery();
	const location = useLocation();
	const [open, setOpen] = useState(false);

	if (isLoading) return null;
	if (!me) {
		return (
			<Link className="button" to={withNext("/login", location.pathname + location.search)}>
				Log in to add to a plan
			</Link>
		);
	}
	return (
		<div className={styles.wrap}>
			<button type="button" className="button button-primary" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
				Add to plan
			</button>
			{open && <PlanMenu exercise={exercise} />}
		</div>
	);
}
