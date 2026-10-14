import { randomUUID } from "node:crypto";
import type { TLogger } from "@cpk/contracts/logging";
import { A } from "@mobily/ts-belt";
import type { Context, ErrorHandler, NotFoundHandler } from "hono";
import { ZodError } from "zod";
import { ERROR_CODE, ERROR_STATUS, errorBody, isServiceError, type TFieldIssue } from "../errors";
import { LOG_EVENT } from "../platform/log-events";
import { CONTEXT_VAR, type TAppEnv } from "./app-env";

const requestIdOf = (c: Context<TAppEnv>): string => c.get(CONTEXT_VAR.REQUEST_ID) ?? randomUUID();

export const issuesOf = (error: ZodError): ReadonlyArray<TFieldIssue> =>
	A.map(error.issues, (issue) => ({
		loc: A.map(issue.path, (segment) => (typeof segment === "symbol" ? String(segment) : segment)),
		msg: issue.message,
	}));

export const errorHandler =
	(fallbackLogger: TLogger): ErrorHandler<TAppEnv> =>
	(error, c): Response => {
		const requestId = requestIdOf(c);
		if (isServiceError(error)) {
			return c.json(errorBody(error.code, requestId, error.details), ERROR_STATUS[error.code]);
		}
		if (error instanceof ZodError) {
			return c.json(
				errorBody(ERROR_CODE.VALIDATION, requestId, issuesOf(error)),
				ERROR_STATUS[ERROR_CODE.VALIDATION],
			);
		}
		(c.get(CONTEXT_VAR.LOGGER) ?? fallbackLogger).error(LOG_EVENT.HTTP_UNHANDLED_ERROR, { err: error });
		return c.json(errorBody(ERROR_CODE.INTERNAL, requestId), ERROR_STATUS[ERROR_CODE.INTERNAL]);
	};

export const notFoundHandler: NotFoundHandler<TAppEnv> = (c): Response =>
	c.json(errorBody(ERROR_CODE.NOT_FOUND, requestIdOf(c)), ERROR_STATUS[ERROR_CODE.NOT_FOUND]);
