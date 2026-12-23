import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";

import { useCreatePlanMutation, useGetPlanQuery, useUpdatePlanMutation } from "../api/plansApi.js";
import ConfirmButton from "../components/ConfirmButton/ConfirmButton.jsx";
import ExercisePicker from "../components/ExercisePicker/ExercisePicker.jsx";
import StatusMessage from "../components/StatusMessage/StatusMessage.jsx";
import Stepper from "../components/Stepper/Stepper.jsx";
import { clearDraft, loadDraft, saveDraft } from "../features/plans/draftStore.js";
import { emptyDraft, fromPlan, moveItem, newItem, toPayload, validateDraft, withKeys } from "../features/plans/planDraft.js";
import { formatRest } from "../features/plans/planFormat.js";
import styles from "./PlanEditorPage.module.css";

const REST_OPTIONS = [0, 30, 45, 60, 90, 120, 180, 240];
const MAX_ITEMS = 40;

function FieldError({ id, message }) {
	if (!message) return null;
	return (
		<p id={id} className={styles.error}>
			{message}
		</p>
	);
}

function ItemRow({ item, index, count, errors, onChange, onMove, onRemove }) {
	const restId = useId();
	const notesId = useId();
	const err = (field) => errors[`items.${index}.${field}`];
	const rowError = errors[`items.${index}`] ?? err("exercise");
	const timed = item.durationSec !== undefined;
	const restOptions = REST_OPTIONS.includes(item.restSec) ? REST_OPTIONS : [...REST_OPTIONS, item.restSec].sort((a, b) => a - b);

	const setMode = (toTime) => {
		if (toTime === timed) return;
		const { reps: _r, durationSec: _d, ...rest } = item;
		onChange(toTime ? { ...rest, durationSec: 60 } : { ...rest, reps: 10 });
	};

	return (
		<li className={`${styles.item} ${rowError ? styles.itemInvalid : ""}`}>
			<div className={styles.itemHead}>
				<span className={styles.number}>{index + 1}</span>
				{item.exercise?.image ? <img src={item.exercise.image} alt="" className={styles.thumb} /> : <span className={styles.thumb} />}
				<h3 className={styles.itemName}>{item.exercise?.name ?? <em>Exercise no longer available</em>}</h3>
				<div className={styles.itemTools}>
					<button type="button" aria-label="Move up" disabled={index === 0} onClick={() => onMove(index, index - 1)}>
						↑
					</button>
					<button type="button" aria-label="Move down" disabled={index === count - 1} onClick={() => onMove(index, index + 1)}>
						↓
					</button>
					<button type="button" aria-label="Remove" onClick={() => onRemove(index)}>
						✕
					</button>
				</div>
			</div>
			<FieldError message={rowError} />

			<div className={styles.grid}>
				<Stepper label="Sets" value={item.sets} min={1} max={20} onChange={(sets) => onChange({ ...item, sets })} />
				<div className={styles.mode} role="group" aria-label="Count by">
					<button type="button" aria-pressed={!timed} onClick={() => setMode(false)}>
						Reps
					</button>
					<button type="button" aria-pressed={timed} onClick={() => setMode(true)}>
						Time
					</button>
				</div>
				{timed ? (
					<Stepper
						label="Time (seconds)"
						value={item.durationSec}
						min={5}
						max={3600}
						step={5}
						onChange={(durationSec) => onChange({ ...item, durationSec })}
					/>
				) : (
					<Stepper label="Reps" value={item.reps} min={1} max={100} onChange={(reps) => onChange({ ...item, reps })} />
				)}
				<Stepper label="Weight" value={item.weight} min={0} max={2000} step={5} unit="lb" onChange={(weight) => onChange({ ...item, weight })} />
				<div className={styles.field}>
					<label htmlFor={restId}>Rest</label>
					<select id={restId} value={item.restSec} onChange={(e) => onChange({ ...item, restSec: Number(e.target.value) })}>
						{restOptions.map((sec) => (
							<option key={sec} value={sec}>
								{sec === 0 ? "No rest" : formatRest(sec)}
							</option>
						))}
					</select>
				</div>
			</div>
			{["sets", "reps", "durationSec", "weight", "restSec"].map((f) => (
				<FieldError key={f} message={err(f)} />
			))}
			<div className={styles.field}>
				<label htmlFor={notesId}>Notes</label>
				<input
					id={notesId}
					value={item.notes}
					maxLength={200}
					placeholder="e.g. pause at the bottom"
					onChange={(e) => onChange({ ...item, notes: e.target.value })}
				/>
				<FieldError message={err("notes")} />
			</div>
		</li>
	);
}

// `initial` is the saved plan (what "unchanged" means); `start` may be restored work.
function PlanForm({ initial, start = initial, restored = false, planId, base = null }) {
	const navigate = useNavigate();
	const [draft, setDraft] = useState(start);
	const [showRestored, setShowRestored] = useState(restored);
	const [errors, setErrors] = useState({ fields: {}, form: "" });
	const [picking, setPicking] = useState(false);
	const [createPlan, { isLoading: creating }] = useCreatePlanMutation();
	const [updatePlan, { isLoading: updating }] = useUpdatePlanMutation();
	const [initialJson] = useState(() => JSON.stringify(toPayload(initial)));
	const dirty = useMemo(() => JSON.stringify(toPayload(draft)) !== initialJson, [draft, initialJson]);
	const saving = creating || updating;

	// Keep unsaved work for this tab; forget it once it matches the saved plan again.
	useEffect(() => {
		if (dirty) saveDraft(planId, base, draft);
		else clearDraft(planId);
	}, [dirty, draft, planId, base]);

	const leave = () => {
		clearDraft(planId);
		navigate(planId ? `/plans/${planId}` : "/plans");
	};

	// Ask before closing the tab or reloading with unsaved changes.
	useEffect(() => {
		if (!dirty) return;
		const warn = (e) => {
			e.preventDefault();
			e.returnValue = "";
		};
		window.addEventListener("beforeunload", warn);
		return () => window.removeEventListener("beforeunload", warn);
	}, [dirty]);

	const setItems = (fn) => setDraft((d) => ({ ...d, items: fn(d.items) }));
	const closePicker = useCallback(() => setPicking(false), []);

	async function save(event) {
		event.preventDefault();
		const local = validateDraft(draft);
		if (Object.keys(local).length) return setErrors({ fields: local, form: "" });
		setErrors({ fields: {}, form: "" });
		try {
			const payload = toPayload(draft);
			const saved = planId ? await updatePlan({ id: planId, ...payload }).unwrap() : await createPlan(payload).unwrap();
			clearDraft(planId);
			navigate(`/plans/${saved.id ?? planId}`, { replace: !planId });
		} catch (error) {
			if (error?.status === 400 && error.data?.errors) {
				setErrors({ fields: error.data.errors, form: "Fix the highlighted fields and save again." });
			} else {
				setErrors({ fields: {}, form: "Couldn't save the plan. Try again." });
			}
		}
	}

	const f = errors.fields;
	return (
		<form className={styles.form} onSubmit={save} noValidate>
			{showRestored && (
				<p className={styles.restored}>
					Restored your unsaved changes.{" "}
					<button
						type="button"
						className={styles.linkButton}
						onClick={() => {
							setDraft(initial);
							setShowRestored(false);
						}}
					>
						Discard them
					</button>
				</p>
			)}
			<div className={styles.field}>
				<label htmlFor="plan-title">Name</label>
				<input
					id="plan-title"
					value={draft.title}
					maxLength={80}
					placeholder="e.g. Push day"
					aria-invalid={f.title ? "true" : undefined}
					aria-describedby={f.title ? "plan-title-error" : undefined}
					onChange={(e) => setDraft({ ...draft, title: e.target.value })}
				/>
				<FieldError id="plan-title-error" message={f.title} />
			</div>
			<div className={styles.field}>
				<label htmlFor="plan-description">Description</label>
				<textarea
					id="plan-description"
					rows={2}
					maxLength={500}
					value={draft.description}
					placeholder="Optional"
					onChange={(e) => setDraft({ ...draft, description: e.target.value })}
				/>
				<FieldError message={f.description} />
			</div>

			<h2 className={styles.sectionTitle}>Exercises</h2>
			<ol className={styles.items} aria-label="Exercises in this plan">
				{draft.items.map((item, i) => (
					<ItemRow
						key={item.key}
						item={item}
						index={i}
						count={draft.items.length}
						errors={f}
						onChange={(next) => setItems((items) => items.map((it, j) => (j === i ? next : it)))}
						onMove={(from, to) => setItems((items) => moveItem(items, from, to))}
						onRemove={(index) => setItems((items) => items.filter((_, j) => j !== index))}
					/>
				))}
			</ol>
			{draft.items.length === 0 && <p className={styles.hint}>No exercises yet. Add a few to build your plan.</p>}
			<FieldError message={f.items} />
			<button
				type="button"
				className={`button ${styles.add}`}
				onClick={() => setPicking(true)}
				disabled={draft.items.length >= MAX_ITEMS}
			>
				Add exercise
			</button>

			{errors.form && (
				<p role="alert" className={styles.alert}>
					{errors.form}
				</p>
			)}
			<div className={styles.footer}>
				{dirty ? (
					<ConfirmButton confirmLabel="Tap again to discard" onConfirm={leave}>
						Cancel
					</ConfirmButton>
				) : (
					<button type="button" className="button" onClick={leave}>
						Cancel
					</button>
				)}
				<button type="submit" className="button button-primary" disabled={saving}>
					{saving ? "Saving…" : "Save plan"}
				</button>
			</div>

			{picking && (
				<ExercisePicker
					onClose={closePicker}
					onPick={(exercise) => {
						setItems((items) => [...items, newItem(exercise)]);
						setPicking(false);
					}}
				/>
			)}
		</form>
	);
}

function NewPlan() {
	const { state } = useLocation();
	const [setup] = useState(() => {
		const stored = loadDraft(null, null);
		const initial = emptyDraft();
		const start = stored ? { ...stored, items: withKeys(stored.items) } : emptyDraft();
		const add = state?.addExercise;
		if (add && typeof add.slug === "string" && typeof add.name === "string") start.items.push(newItem(add));
		return { initial, start, restored: Boolean(stored) };
	});
	return <PlanForm {...setup} />;
}

function EditPlan({ id }) {
	const { currentData, data, error, isFetching, refetch } = useGetPlanQuery(id);
	// Once loaded, keep the form even if a later refetch fails.
	const plan = currentData ?? (data?.id === id ? data : undefined);
	if (!plan && isFetching) return <StatusMessage kind="loading" title="Loading plan…" />;
	if (error?.status === 404) return <StatusMessage kind="empty" title="We couldn't find that plan." />;
	if (error || !plan) return <StatusMessage kind="error" title="Couldn't load this plan." onRetry={refetch} />;
	if (!plan.isOwner) return <StatusMessage kind="empty" title="You can only edit your own plans." />;
	return <EditForm key={`${plan.id}:${plan.updatedAt}`} plan={plan} />;
}

function EditForm({ plan }) {
	const [setup] = useState(() => {
		const initial = fromPlan(plan);
		const stored = loadDraft(plan.id, plan.updatedAt);
		return { initial, start: stored ? { ...stored, items: withKeys(stored.items) } : initial, restored: Boolean(stored) };
	});
	return <PlanForm {...setup} planId={plan.id} base={plan.updatedAt} />;
}

export default function PlanEditorPage() {
	const { id } = useParams();
	useEffect(() => {
		document.title = `${id ? "Edit plan" : "New plan"} · GetFit`;
	}, [id]);
	return (
		<section className={styles.page}>
			<h1>{id ? "Edit plan" : "New plan"}</h1>
			{id ? <EditPlan id={id} /> : <NewPlan />}
		</section>
	);
}
