import AuthPage from "../features/auth/AuthPage.jsx";
import { validateSignup } from "../features/auth/authHelpers.js";
import { useRegisterMutation } from "../api/authApi.js";

const FIELDS = [
	{ name: "username", label: "Username", autoComplete: "username", hint: "3-20 letters, numbers or _", autoCapitalize: "none" },
	{ name: "email", label: "Email", type: "email", autoComplete: "email", inputMode: "email" },
	{ name: "password", label: "Password", type: "password", autoComplete: "new-password", hint: "At least 8 characters" },
];

export default function SignupPage() {
	return (
		<AuthPage
			title="Create your account"
			fields={FIELDS}
			submitLabel="Create account"
			validate={validateSignup}
			useSubmit={useRegisterMutation}
			switchText="Already have an account?"
			switchLabel="Log in"
			switchPath="/login"
		/>
	);
}
