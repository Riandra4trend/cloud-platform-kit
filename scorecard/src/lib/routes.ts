import { ENVIRONMENT_NAME, ENVIRONMENT_NAMES, type TEnvironmentName } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";

export const VIEW = {
	OVERVIEW: "overview",
	ARCHITECTURE: "architecture",
	POLICY: "policy",
	RESOURCES: "resources",
	SLO: "slo",
	ENVIRONMENTS: "environments",
	COST: "cost",
} as const;
export type TView = (typeof VIEW)[keyof typeof VIEW];
export const VIEWS: ReadonlyArray<TView> = [
	VIEW.OVERVIEW,
	VIEW.ARCHITECTURE,
	VIEW.POLICY,
	VIEW.RESOURCES,
	VIEW.SLO,
	VIEW.ENVIRONMENTS,
	VIEW.COST,
];

export type TRoute = { environment: TEnvironmentName; view: TView };

export const DEFAULT_ROUTE: TRoute = { environment: ENVIRONMENT_NAME.PROD, view: VIEW.OVERVIEW };

const HASH_PREFIX = /^#\/?/;
const SEPARATOR = "/";

const isEnvironment = (value: string | undefined): value is TEnvironmentName =>
	value !== undefined && A.includes(ENVIRONMENT_NAMES as ReadonlyArray<string>, value);

const isView = (value: string | undefined): value is TView =>
	value !== undefined && A.includes(VIEWS as ReadonlyArray<string>, value);

export const parseHash = (hash: string): TRoute => {
	const [environment, view] = hash.replace(HASH_PREFIX, "").split(SEPARATOR);
	return {
		environment: isEnvironment(environment) ? environment : DEFAULT_ROUTE.environment,
		view: isView(view) ? view : DEFAULT_ROUTE.view,
	};
};

export const toHash = (route: TRoute): string => `#/${route.environment}/${route.view}`;
