import { useEffect, useRef, useState } from "react";

import { useGetExerciseFiltersQuery, useGetExercisesQuery } from "../../api/exercisesApi.js";
import { label } from "../../features/exercises/exerciseParams.js";
import { summaryOf } from "../../features/plans/planDraft.js";
import StatusMessage from "../StatusMessage/StatusMessage.jsx";
import styles from "./ExercisePicker.module.css";

const SEARCH_DELAY_MS = 300;

// A full-screen sheet on phones (dialog on desktop) for adding exercises to a plan.
export default function ExercisePicker({ onPick, onClose }) {
	const [text, setText] = useState("");
	const [q, setQ] = useState("");
	const [muscle, setMuscle] = useState("");
	const searchRef = useRef(null);
	const filters = useGetExerciseFiltersQuery();
	const args = { limit: 20, ...(q && { q }), ...(muscle && { muscle }) };
	const list = useGetExercisesQuery(args);

	useEffect(() => {
		const timer = setTimeout(() => setQ(text.trim()), SEARCH_DELAY_MS);
		return () => clearTimeout(timer);
	}, [text]);

	useEffect(() => {
		const opener = document.activeElement;
		searchRef.current?.focus();
		const onKey = (e) => e.key === "Escape" && onClose();
		document.addEventListener("keydown", onKey);
		const { overflow } = document.body.style;
		document.body.style.overflow = "hidden";
		return () => {
			document.removeEventListener("keydown", onKey);
			document.body.style.overflow = overflow;
			opener?.focus?.();
		};
	}, [onClose]);

	return (
		<div className={styles.backdrop} onClick={(e) => e.target === e.currentTarget && onClose()}>
			<div className={styles.sheet} role="dialog" aria-modal="true" aria-labelledby="picker-title">
				<div className={styles.head}>
					<h2 id="picker-title">Add an exercise</h2>
					<button type="button" className="button" onClick={onClose}>
						Done
					</button>
				</div>
				<div className={styles.filters}>
					<label>
						<span className="visually-hidden">Search exercises</span>
						<input
							ref={searchRef}
							type="search"
							placeholder="Search exercises"
							value={text}
							onChange={(e) => setText(e.target.value)}
						/>
					</label>
					<label>
						<span className="visually-hidden">Muscle</span>
						<select value={muscle} onChange={(e) => setMuscle(e.target.value)}>
							<option value="">Any muscle</option>
							{filters.data?.muscles.map((m) => (
								<option key={m} value={m}>
									{label(m)}
								</option>
							))}
						</select>
					</label>
				</div>
				<div className={styles.results}>
					{list.isError ? (
						<StatusMessage kind="error" title="Couldn't load exercises." onRetry={list.refetch} />
					) : !list.data ? (
						<StatusMessage kind="loading" title="Loading…" />
					) : list.data.items.length === 0 ? (
						<StatusMessage kind="empty" title="No exercises match." />
					) : (
						<ul>
							{list.data.items.map((e) => (
								<li key={e.slug}>
									<button type="button" className={styles.result} aria-label={`Add ${e.name}`} onClick={() => onPick(summaryOf(e))}>
										{e.images[0] ? <img src={e.images[0]} alt="" loading="lazy" /> : <span className={styles.noimg} />}
										<span className={styles.resultText}>
											<strong>{e.name}</strong>
											<small>
												{label(e.primaryMuscles[0])} · {label(e.equipment ?? "body only")}
											</small>
										</span>
										<span className={styles.plus} aria-hidden="true">
											+
										</span>
									</button>
								</li>
							))}
						</ul>
					)}
				</div>
			</div>
		</div>
	);
}
