import { useEffect, useId, useState } from "react";

import { label } from "../../features/exercises/exerciseParams.js";
import styles from "./ExerciseFilters.module.css";

const SELECTS = [
	{ key: "muscle", list: "muscles", text: "Muscle" },
	{ key: "equipment", list: "equipment", text: "Equipment" },
	{ key: "level", list: "levels", text: "Level" },
	{ key: "category", list: "categories", text: "Type" },
];

const SEARCH_DELAY_MS = 300;

export default function ExerciseFilters({ params, filters, onChange, onClear, canClear }) {
	const [open, setOpen] = useState(false);
	const [query, setQuery] = useState(params.q);
	const panelId = useId();

	// Follow the URL when it changes from outside (Clear filters, back button).
	const [lastUrlQuery, setLastUrlQuery] = useState(params.q);
	if (params.q !== lastUrlQuery) {
		setLastUrlQuery(params.q);
		// Keep what's typed (e.g. a trailing space) when the URL just caught up with it.
		if (params.q !== query.trim()) setQuery(params.q);
	}

	useEffect(() => {
		if (query.trim() === params.q) return;
		const timer = setTimeout(() => onChange({ q: query.trim() }, { replace: true }), SEARCH_DELAY_MS);
		return () => clearTimeout(timer);
	}, [query, params.q, onChange]);

	return (
		<div className={styles.filters}>
			<div className={styles.top}>
				<label className={styles.search}>
					<span className="visually-hidden">Search exercises</span>
					<input
						type="search"
						placeholder="Search exercises"
						value={query}
						maxLength={100}
						onChange={(e) => setQuery(e.target.value)}
					/>
				</label>
				<button
					type="button"
					className={`button ${styles.toggle}`}
					aria-expanded={open}
					aria-controls={panelId}
					onClick={() => setOpen((o) => !o)}
				>
					Filters
				</button>
			</div>
			<div id={panelId} className={`${styles.panel} ${open ? styles.open : ""}`}>
				{SELECTS.map(({ key, list, text }) => (
					<label key={key} className={styles.select}>
						<span>{text}</span>
						<select value={params[key]} onChange={(e) => onChange({ [key]: e.target.value })}>
							<option value="">Any</option>
							{(filters?.[list] ?? (params[key] ? [params[key]] : [])).map((value) => (
								<option key={value} value={value}>
									{label(value)}
								</option>
							))}
						</select>
					</label>
				))}
				{canClear && (
					<button type="button" className={`button ${styles.clear}`} onClick={onClear}>
						Clear filters
					</button>
				)}
			</div>
		</div>
	);
}
