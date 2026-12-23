import { useState } from "react";

import styles from "./ExerciseImage.module.css";

// Fixed 4:3 box so the layout never jumps; shows "No photo" when missing or broken.
export default function ExerciseImage({ src, alt }) {
	const [failed, setFailed] = useState(false);
	return (
		<div className={styles.box}>
			{src && !failed ? (
				<img src={src} alt={alt} loading="lazy" decoding="async" onError={() => setFailed(true)} />
			) : (
				<div className={styles.placeholder}>
					<svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true">
						<path
							fill="currentColor"
							d="M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm1 2v9.6l4-4 3 3 3-3.5 4 4.4V7H5Zm4.5 1.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Z"
						/>
					</svg>
					<span>No photo</span>
				</div>
			)}
		</div>
	);
}
