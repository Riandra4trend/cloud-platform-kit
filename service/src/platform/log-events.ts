export const LOG_EVENT = {
	HTTP_REQUEST: "http.request",
	HTTP_UNHANDLED_ERROR: "http.unhandled_error",
	CONSENT_RECORDED: "consent.recorded",
	SERVER_STARTED: "server.started",
	SERVER_DRAINING: "server.draining",
	SERVER_STOPPED: "server.stopped",
	CONFIG_INVALID: "config.invalid",
	TELEMETRY_FLUSH_FAILED: "telemetry.flush_failed",
	READINESS_FAILED: "readiness.failed",
} as const;
