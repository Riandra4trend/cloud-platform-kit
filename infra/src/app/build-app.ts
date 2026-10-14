import { A, D } from "@mobily/ts-belt";
import { App } from "aws-cdk-lib";
import { PATH_METADATA_ENABLE_CONTEXT } from "aws-cdk-lib/cx-api";
import type { TEnvironmentConfig } from "../config/environment-config";
import { applyPlatformPolicy } from "../policy/apply-policy";
import { createCheckLedger, type TCheckLedger } from "../policy/ledger";
import { CDK_CONTEXT } from "./context";
import { createPlatformStage, type TPlatformStage } from "./platform-stage";

export type TPlatformApp = {
	app: App;
	stages: ReadonlyArray<TPlatformStage>;
	ledger: TCheckLedger;
};

export const AVAILABILITY_ZONE_PROVIDER = "availability-zones";

export const availabilityZoneContext = (
	configs: ReadonlyArray<TEnvironmentConfig>,
): Readonly<Record<string, ReadonlyArray<string>>> =>
	D.fromPairs(
		A.map(
			configs,
			(config) =>
				[
					`${AVAILABILITY_ZONE_PROVIDER}:account=${config.account}:region=${config.region}`,
					config.availabilityZones,
				] as const,
		),
	);

export type TBuildOptions = {
	outdir?: string;
	context?: Readonly<Record<string, unknown>>;
};

export const buildPlatformApp = (
	configs: ReadonlyArray<TEnvironmentConfig>,
	options: TBuildOptions = {},
): TPlatformApp => {
	const app = new App({
		outdir: options.outdir,
		context: {
			...CDK_CONTEXT,
			[PATH_METADATA_ENABLE_CONTEXT]: true,
			...availabilityZoneContext(configs),
			...options.context,
		},
		analyticsReporting: false,
	});
	const ledger = createCheckLedger();
	const stages = A.map(configs, (config) => createPlatformStage(app, config));
	applyPlatformPolicy(app, stages, ledger);
	return { app, stages, ledger };
};
