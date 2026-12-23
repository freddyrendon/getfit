import styles from "./StatusMessage.module.css";

// Loading, error and empty states share one look. Errors offer "Try again".
export default function StatusMessage({ kind, title, children, onRetry }) {
	return (
		<div className={styles.status} role={kind === "error" ? "alert" : "status"} aria-busy={kind === "loading" || undefined}>
			{kind === "loading" && <span className={styles.spinner} aria-hidden="true" />}
			{title && <p className={styles.title}>{title}</p>}
			{children}
			{onRetry && (
				<button type="button" className="button" onClick={onRetry}>
					Try again
				</button>
			)}
		</div>
	);
}
