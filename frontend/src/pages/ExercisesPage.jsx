import { useCallback, useEffect, useId, useState } from "react";
import { useSearchParams } from "react-router";

import { useGetExerciseFiltersQuery, useGetExercisesQuery } from "../api/exercisesApi.js";
import BodyDiagram from "../components/BodyDiagram/BodyDiagram.jsx";
import ExerciseCard from "../components/ExerciseCard/ExerciseCard.jsx";
import ExerciseFilters from "../components/ExerciseFilters/ExerciseFilters.jsx";
import StatusMessage from "../components/StatusMessage/StatusMessage.jsx";
import { EMPTY_PARAMS, hasFilters, parseExerciseParams, toApiArgs, toSearchParams } from "../features/exercises/exerciseParams.js";
import styles from "./ExercisesPage.module.css";

export default function ExercisesPage() {
	const [searchParams, setSearchParams] = useSearchParams();
	const filters = useGetExerciseFiltersQuery();
	const params = parseExerciseParams(searchParams, filters.data);
	// Wait for the filter lists so unknown URL values are dropped before asking the API.
	const ready = Boolean(filters.data) || filters.isError;
	const list = useGetExercisesQuery(toApiArgs(params), { skip: !ready });

	useEffect(() => {
		document.title = "Exercises · GetFit";
	}, []);

	const search = searchParams.toString();
	const update = useCallback(
		(changes, { replace = false } = {}) => {
			const current = parseExerciseParams(new URLSearchParams(search), filters.data);
			// Any filter change starts again from page 1.
			const next = { ...current, ...changes, page: changes.page ?? 1 };
			setSearchParams(toSearchParams(next), { replace });
			if (changes.page) window.scrollTo?.({ top: 0 });
		},
		[search, filters.data, setSearchParams],
	);
	const clear = () => setSearchParams(toSearchParams(EMPTY_PARAMS));
	const [bodyOpen, setBodyOpen] = useState(false);
	const bodyId = useId();
	// Picking the selected muscle again clears it.
	const pickMuscle = (muscle) => update({ muscle: muscle === params.muscle ? "" : muscle });

	const data = list.data;
	const lastPage = data?.totalPages ?? 0;

	// A page past the end (old link, fewer results now) goes to the last page.
	useEffect(() => {
		if (lastPage > 0 && params.page > lastPage) update({ page: lastPage }, { replace: true });
	}, [lastPage, params.page, update]);
	return (
		<section>
			<h1>Exercises</h1>
			<ExerciseFilters
				params={params}
				filters={filters.data}
				onChange={update}
				onClear={clear}
				canClear={hasFilters(params)}
			/>

			<div className={styles.body}>
				<button
					type="button"
					className="button"
					aria-expanded={bodyOpen}
					aria-controls={bodyId}
					onClick={() => setBodyOpen((o) => !o)}
				>
					Pick on body
				</button>
				<div id={bodyId} className={styles.bodyPanel} hidden={!bodyOpen}>
					<BodyDiagram selected={params.muscle} onSelect={pickMuscle} />
				</div>
			</div>

			{list.isError ? (
				<StatusMessage kind="error" title="Couldn't load exercises." onRetry={list.refetch}>
					<p>Check your connection and try again.</p>
				</StatusMessage>
			) : !data || (list.isFetching && !data.items.length) ? (
				<StatusMessage kind="loading" title="Loading exercises…" />
			) : data.total === 0 ? (
				<StatusMessage kind="empty" title="No exercises match these filters.">
					<button type="button" className="button" onClick={clear}>
						Clear filters
					</button>
				</StatusMessage>
			) : (
				<>
					<p className={styles.count} aria-live="polite">
						{data.total} {data.total === 1 ? "exercise" : "exercises"}
					</p>
					<div className={`${styles.grid} ${list.isFetching ? styles.stale : ""}`}>
						{data.items.map((exercise) => (
							<ExerciseCard key={exercise.slug} exercise={exercise} />
						))}
					</div>
					{data.totalPages > 1 && (
						<nav className={styles.pager} aria-label="Pages">
							<button type="button" className="button" disabled={params.page <= 1} onClick={() => update({ page: params.page - 1 })}>
								Previous
							</button>
							<span>
								Page {params.page} of {data.totalPages}
							</span>
							<button
								type="button"
								className="button"
								disabled={params.page >= data.totalPages}
								onClick={() => update({ page: params.page + 1 })}
							>
								Next
							</button>
						</nav>
					)}
				</>
			)}
		</section>
	);
}
