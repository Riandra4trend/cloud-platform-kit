import { API_PATH } from "./domain/constants";

const DEFAULT_PORT = "8080";
const TIMEOUT_MS = 3000;
const EXIT = { HEALTHY: 0, UNHEALTHY: 1 } as const;

const check = async (): Promise<number> => {
	const port = process.env.PORT ?? DEFAULT_PORT;
	try {
		const response = await fetch(`http://127.0.0.1:${port}${API_PATH.HEALTH}`, {
			signal: AbortSignal.timeout(TIMEOUT_MS),
		});
		return response.ok ? EXIT.HEALTHY : EXIT.UNHEALTHY;
	} catch {
		return EXIT.UNHEALTHY;
	}
};

process.exitCode = await check();
