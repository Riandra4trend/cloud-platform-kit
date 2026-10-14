import type { TLogger } from "@cpk/contracts/logging";
import type { Span } from "@opentelemetry/api";

export const CONTEXT_VAR = {
	REQUEST_ID: "requestId",
	LOGGER: "logger",
	SPAN: "span",
} as const;

export type TAppEnv = {
	Variables: {
		requestId: string;
		logger: TLogger;
		span: Span;
	};
};
