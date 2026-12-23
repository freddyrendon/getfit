import { Route, Routes } from "react-router";

import Layout from "./components/Layout/Layout.jsx";
import RequireAuth from "./components/RequireAuth/RequireAuth.jsx";
import ExerciseDetailPage from "./pages/ExerciseDetailPage.jsx";
import ExercisesPage from "./pages/ExercisesPage.jsx";
import HomePage from "./pages/HomePage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import PlanDetailPage from "./pages/PlanDetailPage.jsx";
import PlanEditorPage from "./pages/PlanEditorPage.jsx";
import PlansPage from "./pages/PlansPage.jsx";
import SignupPage from "./pages/SignupPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";

export default function App() {
	return (
		<Layout>
			<Routes>
				<Route path="/" element={<HomePage />} />
				<Route path="/exercises" element={<ExercisesPage />} />
				<Route path="/exercises/:slug" element={<ExerciseDetailPage />} />
				<Route
					path="/plans"
					element={
						<RequireAuth>
							<PlansPage />
						</RequireAuth>
					}
				/>
				<Route
					path="/plans/new"
					element={
						<RequireAuth>
							<PlanEditorPage />
						</RequireAuth>
					}
				/>
				<Route
					path="/plans/:id/edit"
					element={
						<RequireAuth>
							<PlanEditorPage />
						</RequireAuth>
					}
				/>
				<Route
					path="/plans/:id"
					element={
						<RequireAuth>
							<PlanDetailPage />
						</RequireAuth>
					}
				/>
				<Route path="/login" element={<LoginPage />} />
				<Route path="/signup" element={<SignupPage />} />
				<Route path="*" element={<NotFoundPage />} />
			</Routes>
		</Layout>
	);
}
