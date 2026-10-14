import { ENVIRONMENT_NAME } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import { type App, AspectPriority, Aspects, type CfnResource, Stage, Validations } from "aws-cdk-lib";
import type { TPlatformStage } from "../app/platform-stage";
import type { TCheckLedger } from "./ledger";
import { AuditedAwsSolutionsChecks, PlatformChecks } from "./packs";
import { residencyGuard } from "./residency/residency-guard";

export const productionResolver = (
	stages: ReadonlyArray<TPlatformStage>,
): ((node: CfnResource) => boolean) => {
	const production = new Set(
		A.map(
			A.filter(stages, (entry) => entry.config.name === ENVIRONMENT_NAME.PROD),
			(entry) => entry.stage.stageName,
		),
	);
	return (node: CfnResource): boolean => production.has(Stage.of(node)?.stageName ?? "");
};

export const applyPlatformPolicy = (
	app: App,
	stages: ReadonlyArray<TPlatformStage>,
	ledger: TCheckLedger,
): void => {
	A.forEach(stages, (entry) => {
		const approvedRegions = new Set(A.map(entry.config.approvedRegions, (approval) => approval.region));
		Aspects.of(entry.stage).add(residencyGuard({ approvedRegions }), { priority: AspectPriority.READONLY });
	});
	Validations.of(app).addPlugins(
		new AuditedAwsSolutionsChecks(app, ledger),
		new PlatformChecks(app, ledger, productionResolver(stages)),
	);
};
