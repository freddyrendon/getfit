import { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";

import { useGetMeQuery } from "../../api/authApi.js";
import FormField from "../../components/FormField/FormField.jsx";
import styles from "../../components/AuthForm/AuthForm.module.css";
import { describeAuthError, safeNext, withNext } from "./authHelpers.js";

// Shared by the log in and sign up pages.
export default function AuthPage({ title, fields, submitLabel, validate, useSubmit, switchText, switchLabel, switchPath }) {
	const [searchParams] = useSearchParams();
	const next = safeNext(searchParams.get("next"));
	const navigate = useNavigate();
	const [submit, { isLoading }] = useSubmit();
	const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.name, ""])));
	const [errors, setErrors] = useState({ fields: {}, form: "" });
	const { data: me } = useGetMeQuery();

	async function handleSubmit(event) {
		event.preventDefault();
		const fieldErrors = validate(values);
		if (Object.keys(fieldErrors).length) return setErrors({ fields: fieldErrors, form: "" });
		setErrors({ fields: {}, form: "" });
		try {
			await submit({ ...values, ...(values.username !== undefined && { username: values.username.trim() }) }).unwrap();
			navigate(next, { replace: true });
		} catch (error) {
			setErrors(describeAuthError(error));
		}
	}

	// Already logged in (e.g. opened /login from a bookmark): go where they were headed.
	if (me && !isLoading) return <Navigate to={next} replace />;

	return (
		<section className={styles.page}>
			<h1>{title}</h1>
			<form className={styles.form} onSubmit={handleSubmit} noValidate>
				{errors.form && (
					<p role="alert" className={styles.alert}>
						{errors.form}
					</p>
				)}
				{fields.map(({ name, label, ...props }) => (
					<FormField
						key={name}
						label={label}
						name={name}
						value={values[name]}
						error={errors.fields[name]}
						onChange={(e) => setValues((v) => ({ ...v, [name]: e.target.value }))}
						{...props}
					/>
				))}
				<button type="submit" className="button button-primary" disabled={isLoading}>
					{isLoading ? "Please wait…" : submitLabel}
				</button>
			</form>
			<p className={styles.switch}>
				{switchText} <Link to={withNext(switchPath, next)}>{switchLabel}</Link>
			</p>
		</section>
	);
}
