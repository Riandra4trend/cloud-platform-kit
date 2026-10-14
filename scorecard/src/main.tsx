import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./styles/index.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";

const ROOT_ID = "root";
const container = document.getElementById(ROOT_ID);

if (container !== null) {
	createRoot(container).render(
		<StrictMode>
			<App />
		</StrictMode>,
	);
}
