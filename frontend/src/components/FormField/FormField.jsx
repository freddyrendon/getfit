import { useId } from "react";

import styles from "../AuthForm/AuthForm.module.css";

export default function FormField({ label, error, hint, ...inputProps }) {
	const id = useId();
	const messageId = `${id}-message`;
	const message = error || hint;
	return (
		<div className={styles.field}>
			<label htmlFor={id}>{label}</label>
			<input
				id={id}
				aria-invalid={error ? "true" : undefined}
				aria-describedby={message ? messageId : undefined}
				{...inputProps}
			/>
			{message && (
				<p id={messageId} className={error ? styles.error : styles.hint}>
					{message}
				</p>
			)}
		</div>
	);
}
