import { defineConfig } from "@playwright/test";

const PORT = 4174;
const BASE_URL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
	testDir: "./e2e",
	timeout: 60_000,
	workers: 1,
	reporter: "list",
	use: {
		baseURL: BASE_URL,
		channel: "chrome",
		viewport: { width: 1440, height: 900 },
		deviceScaleFactor: 1,
	},
	webServer: {
		command: `npx vite preview --host 127.0.0.1 --port ${PORT} --strictPort`,
		url: BASE_URL,
		reuseExistingServer: false,
		timeout: 60_000,
	},
});
