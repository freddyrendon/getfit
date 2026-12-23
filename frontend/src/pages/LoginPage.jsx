import AuthPage from "../features/auth/AuthPage.jsx";
import { validateLogin } from "../features/auth/authHelpers.js";
import { useLoginMutation } from "../api/authApi.js";

const FIELDS = [
	{ name: "email", label: "Email", type: "email", autoComplete: "email", inputMode: "email" },
	{ name: "password", label: "Password", type: "password", autoComplete: "current-password" },
];

export default function LoginPage() {
	return (
		<AuthPage
			title="Log in"
			fields={FIELDS}
			submitLabel="Log in"
			validate={validateLogin}
			useSubmit={useLoginMutation}
			switchText="New to GetFit?"
			switchLabel="Create an account"
			switchPath="/signup"
		/>
	);
}
