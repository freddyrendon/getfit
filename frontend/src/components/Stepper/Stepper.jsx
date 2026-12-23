import { useId, useState } from "react";

import styles from "./Stepper.module.css";

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

// Big −/+ buttons around a number box: easy one-handed at the gym.
export default function Stepper({ label, value, min, max, step = 1, unit, onChange }) {
	const id = useId();
	const [text, setText] = useState(String(value));
	const [lastValue, setLastValue] = useState(value);
	if (value !== lastValue) {
		setLastValue(value);
		setText(String(value));
	}

	const commit = (raw) => {
		const parsed = Number(raw);
		if (raw.trim() === "" || !Number.isFinite(parsed)) return setText(String(value));
		const next = clamp(parsed, min, max);
		setText(String(next));
		if (next !== value) onChange(next);
	};
	const lower = label.toLowerCase();

	return (
		<div className={styles.stepper}>
			<label htmlFor={id} className={styles.label}>
				{label}
			</label>
			<div className={styles.controls}>
				<button
					type="button"
					aria-label={`Decrease ${lower}`}
					disabled={value <= min}
					onClick={() => onChange(clamp(value - step, min, max))}
				>
					−
				</button>
				<input
					id={id}
					type="number"
					inputMode="decimal"
					min={min}
					max={max}
					step="any"
					value={text}
					onChange={(e) => {
						const raw = e.target.value;
						setText(raw);
						// Count a valid number right away, so Enter (or Go) saves what is shown.
						const parsed = Number(raw);
						if (raw.trim() !== "" && Number.isFinite(parsed) && parsed >= min && parsed <= max && parsed !== value) {
							setLastValue(parsed);
							onChange(parsed);
						}
					}}
					onBlur={(e) => commit(e.target.value)}
				/>
				{unit && <span className={styles.unit}>{unit}</span>}
				<button
					type="button"
					aria-label={`Increase ${lower}`}
					disabled={value >= max}
					onClick={() => onChange(clamp(value + step, min, max))}
				>
					+
				</button>
			</div>
		</div>
	);
}
