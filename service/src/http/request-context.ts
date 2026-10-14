import { randomUUID } from "node:crypto";
import type { TLogger } from "@cpk/contracts/logging";
import type { MiddlewareHandler } from "hono";
import { API_PATH, HEADER } from "../domain/constants";
import { LOG_EVENT } from "../platform/log-events";
import { CONTEXT_VAR, type TAppEnv } from "./app-env";

const SAFE_REQUEST_ID = /^[A-Za-z0-9._-]{8,64}$/;
const QUIET_PATHS: ReadonlySet<string> = new Set([API_PATH.HEALTH, API_PATH.READY]);

export const isSafeRequestId = (value: string | undefined): value is string =>
	value !== undefined && SAFE_REQUEST_ID.test(value);

export const requestContext =
	(logger: TLogger, now: () => number = Date.now): MiddlewareHandler<TAppEnv> =>
	async (c, next): Promise<void> => {
		const incoming = c.req.header(HEADER.REQUEST_ID);
		const requestId = isSafeRequestId(incoming) ? incoming : randomUUID();
		const started = now();
		c.set(CONTEXT_VAR.REQUEST_ID, requestId);
		c.set(CONTEXT_VAR.LOGGER, logger.child({ request_id: requestId }));
		await next();
		c.header(HEADER.REQUEST_ID, requestId);
		const fields = {
			method: c.req.method,
			route: c.req.routePath,
			status: c.res.status,
			duration_ms: now() - started,
		};
		const requestLogger = c.get(CONTEXT_VAR.LOGGER);
		const write = QUIET_PATHS.has(c.req.path) ? requestLogger.debug : requestLogger.info;
		write(LOG_EVENT.HTTP_REQUEST, fields);
	};
