import { APP_VERSION } from "@cpk/contracts";
import { Hono } from "hono";
import { API_PATH, HEALTH_STATUS, READINESS_STATUS, SERVICE_NAME } from "../domain/constants";
import { ERROR_CODE, EServiceError } from "../errors";
import type { TAppEnv } from "../http/app-env";
import { allHealthy, runProbes, type TProbe } from "./readiness";

export type TLifecycle = {
	isDraining: () => boolean;
	startedAt: number;
};

export type THealthDependencies = {
	environment: string;
	probes: ReadonlyArray<TProbe>;
	lifecycle: TLifecycle;
	now: () => number;
};

const OK = 200;
const UNAVAILABLE = 503;
const MILLISECONDS_PER_SECOND = 1000;

export const healthRoutes = (deps: THealthDependencies): Hono<TAppEnv> => {
	const routes = new Hono<TAppEnv>();
	routes.get(API_PATH.HEALTH, (c) => {
		const draining = deps.lifecycle.isDraining();
		return c.json(
			{
				status: draining ? HEALTH_STATUS.DRAINING : HEALTH_STATUS.OK,
				service: SERVICE_NAME,
				version: APP_VERSION,
				environment: deps.environment,
				uptime_seconds: Math.floor((deps.now() - deps.lifecycle.startedAt) / MILLISECONDS_PER_SECOND),
			},
			draining ? UNAVAILABLE : OK,
		);
	});
	routes.get(API_PATH.READY, async (c) => {
		const checks = await runProbes(deps.probes);
		if (deps.lifecycle.isDraining() || !allHealthy(checks)) {
			throw new EServiceError(ERROR_CODE.NOT_READY, { checks });
		}
		return c.json({ status: READINESS_STATUS.READY, version: APP_VERSION, checks }, OK);
	});
	return routes;
};
