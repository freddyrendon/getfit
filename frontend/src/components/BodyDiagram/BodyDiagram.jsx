import { FILTER_MUSCLES } from "./muscles.js";
import { REGIONS, SILHOUETTE } from "./regions.js";
import { label } from "../../features/exercises/exerciseParams.js";
import styles from "./BodyDiagram.module.css";

// Only the first shape of each muscle is a keyboard/screen-reader button;
// the others (mirrored side, other view) are clickable but hidden from them.
const firstOfMuscle = new Set();
const SHAPES = REGIONS.map((region, i) => {
	const primary = !firstOfMuscle.has(region.muscle);
	firstOfMuscle.add(region.muscle);
	return { ...region, key: i, primary };
});

function Figure({ view, selected, onSelect }) {
	return (
		<svg viewBox="0 0 200 420" className={styles.figure} aria-label={view === "front" ? "Front" : "Back"} role="group">
			<g className={styles.silhouette} aria-hidden="true">
				{SILHOUETTE.map((d) => (
					<path key={d} d={d} />
				))}
			</g>
			{SHAPES.filter((s) => s.view === view).map(({ key, muscle, d, primary }) => {
				const isSelected = selected === muscle;
				const select = () => onSelect(muscle);
				return (
					<path
						key={key}
						d={d}
						className={styles.region}
						data-muscle={muscle}
						data-selected={isSelected}
						onClick={select}
						{...(primary
							? {
									role: "button",
									tabIndex: 0,
									"aria-label": label(muscle),
									"aria-pressed": isSelected,
									onKeyDown: (e) => {
										if (e.key === "Enter" || e.key === " ") {
											e.preventDefault();
											select();
										}
									},
								}
							: { "aria-hidden": true })}
					>
						<title>{label(muscle)}</title>
					</path>
				);
			})}
			<text x="100" y="414" textAnchor="middle" className={styles.caption} aria-hidden="true">
				{view === "front" ? "Front" : "Back"}
			</text>
		</svg>
	);
}

export default function BodyDiagram({ selected = "", onSelect }) {
	return (
		<div className={styles.diagram}>
			<div className={styles.figures} role="group" aria-label="Body diagram">
				<Figure view="front" selected={selected} onSelect={onSelect} />
				<Figure view="back" selected={selected} onSelect={onSelect} />
			</div>
			<ul className={styles.list} aria-label="All muscles">
				{FILTER_MUSCLES.map((muscle) => (
					<li key={muscle}>
						<button type="button" className={styles.chip} aria-pressed={selected === muscle} onClick={() => onSelect(muscle)}>
							{label(muscle)}
						</button>
					</li>
				))}
			</ul>
		</div>
	);
}
