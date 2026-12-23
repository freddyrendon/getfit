import { Link, useLocation } from "react-router";

import { useGetMeQuery, useLogoutMutation } from "../../api/authApi.js";
import { withNext } from "../../features/auth/authHelpers.js";
import styles from "./AuthNav.module.css";

export default function AuthNav() {
	const { data: me, isLoading } = useGetMeQuery();
	const [logout, { isLoading: loggingOut, isError: logoutFailed }] = useLogoutMutation();
	const location = useLocation();

	if (isLoading) return null;

	if (me) {
		return (
			<div className={styles.nav}>
				<span className={styles.user}>{me.username}</span>
				<button type="button" className="button" onClick={() => logout()} disabled={loggingOut}>
					Log out
				</button>
				{logoutFailed && (
					<p role="alert" className={styles.toast}>
						Couldn't log out. Try again.
					</p>
				)}
			</div>
		);
	}

	const onAuthPage = ["/login", "/signup"].includes(location.pathname);
	const here = location.pathname + location.search;
	return (
		<div className={styles.nav}>
			<Link to={onAuthPage ? "/login" : withNext("/login", here)} className="button">
				Log in
			</Link>
			<Link to={onAuthPage ? "/signup" : withNext("/signup", here)} className="button button-primary">
				Sign up
			</Link>
		</div>
	);
}
