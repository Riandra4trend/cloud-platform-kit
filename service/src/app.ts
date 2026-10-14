import type { TLogger } from "@cpk/contracts/logging";
import { Hono } from "hono";
import type { TServiceConfig } from "./config";
import { consentRoutes } from "./consents/consent-routes";
import type { TConsentStore } from "./consents/consent-schema";
import { healthRoutes, type TLifecycle } from "./health/health-routes";
import type { TProbe } from "./health/readiness";
import type { TAppEnv } from "./http/app-env";
import { errorHandler, notFoundHandler } from "./http/error-handler";
import { requestContext } from "./http/request-context";
import { httpTracing } from "./http/tracing";
import type { TTelemetry } from "./telemetry/telemetry";

export type TServiceDependencies = {
	config: TServiceConfig;
	logger: TLogger;
	telemetry: TTelemetry;
	store: TConsentStore;
	probes: ReadonlyArray<TProbe>;
	lifecycle: TLifecycle;
	now: () => number;
};

const ALL_ROUTES = "*";
const ROOT = "/";

export const createApp = (deps: TServiceDependencies): Hono<TAppEnv> => {
	const app = new Hono<TAppEnv>();
	app.use(ALL_ROUTES, requestContext(deps.logger, deps.now));
	app.use(ALL_ROUTES, httpTracing(deps.telemetry));
	app.route(
		ROOT,
		healthRoutes({
			environment: deps.config.APP_ENV,
			probes: deps.probes,
			lifecycle: deps.lifecycle,
			now: deps.now,
		}),
	);
	app.route(
		ROOT,
		consentRoutes({ store: deps.store, telemetry: deps.telemetry, maxBodyBytes: deps.config.MAX_BODY_BYTES }),
	);
	app.notFound(notFoundHandler);
	app.onError(errorHandler(deps.logger));
	return app;
};
