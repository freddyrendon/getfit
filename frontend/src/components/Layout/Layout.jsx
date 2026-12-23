import { useEffect } from "react";
import { Link, NavLink, useLocation, useNavigationType } from "react-router";

import { useGetMeQuery } from "../../api/authApi.js";
import AuthNav from "../AuthNav/AuthNav.jsx";
import styles from "./Layout.module.css";

export default function Layout({ children }) {
	const { pathname } = useLocation();
	const navigationType = useNavigationType();
	const { data: me } = useGetMeQuery();

	// A new page starts at the top; Back/Forward (POP) keeps the browser's own scroll restore.
	useEffect(() => {
		if (navigationType !== "POP") window.scrollTo(0, 0);
	}, [pathname, navigationType]);

	return (
		<div className={styles.shell}>
			<a className={styles.skip} href="#main">
				Skip to content
			</a>
			<header className={styles.header}>
				<Link to="/" className={styles.logo}>
					GetFit
				</Link>
				<nav className={styles.nav} aria-label="Main">
					<NavLink to="/exercises" className={({ isActive }) => (isActive ? styles.active : undefined)}>
						Exercises
					</NavLink>
					{me && (
						<NavLink to="/plans" className={({ isActive }) => (isActive ? styles.active : undefined)}>
							My plans
						</NavLink>
					)}
				</nav>
				<div className={styles.auth}>
					<AuthNav />
				</div>
			</header>
			<main id="main" className={styles.main}>
				{children}
			</main>
			<footer className={styles.footer}>
				<p>
					Built by Freddy Rendon, revamped from a 2022 App Academy team project.{" "}
					<a href="https://github.com/freddyrendon/getfit">Source and credits</a>
				</p>
				<p>
					Exercise data:{" "}
					<a href="https://github.com/yuhonas/free-exercise-db">free-exercise-db</a> (public domain).
				</p>
			</footer>
		</div>
	);
}
