import { useEffect, useState } from "react";

// Two-tap confirm without browser dialogs: "Delete" → "Tap again to delete" (4 s).
export default function ConfirmButton({ children, confirmLabel, onConfirm, disabled, className = "button" }) {
	const [armed, setArmed] = useState(false);

	useEffect(() => {
		if (!armed) return;
		const timer = setTimeout(() => setArmed(false), 4000);
		return () => clearTimeout(timer);
	}, [armed]);

	return (
		<button
			type="button"
			className={`${className} ${armed ? "button-danger" : ""}`}
			disabled={disabled}
			onClick={() => {
				if (!armed) return setArmed(true);
				setArmed(false);
				onConfirm();
			}}
		>
			{armed ? confirmLabel : children}
		</button>
	);
}
