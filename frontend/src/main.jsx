import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import { BrowserRouter } from "react-router";

import App from "./App.jsx";
import { makeStore } from "./app/store.js";
import "./styles/tokens.css";
import "./styles/global.css";

createRoot(document.getElementById("root")).render(
	<StrictMode>
		<Provider store={makeStore()}>
			<BrowserRouter>
				<App />
			</BrowserRouter>
		</Provider>
	</StrictMode>,
);
