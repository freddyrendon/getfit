import { Navigate, useLocation } from "react-router";

import { useGetMeQuery } from "../../api/authApi.js";
import { withNext } from "../../features/auth/authHelpers.js";
import StatusMessage from "../StatusMessage/StatusMessage.jsx";

// Wraps pages that need an account; logged-out visitors go to log in and come back.
export default function RequireAuth({ children }) {
	const { data: me, isLoading, isError, refetch } = useGetMeQuery();
	const location = useLocation();

	if (isLoading) return <StatusMessage kind="loading" title="Loading…" />;
	if (isError) return <StatusMessage kind="error" title="Couldn't check your login." onRetry={refetch} />;
	if (!me) return <Navigate to={withNext("/login", location.pathname + location.search)} replace />;
	return children;
}
