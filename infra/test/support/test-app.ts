import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { App, AspectPriority, Aspects, Stack, type StackProps, Validations } from "aws-cdk-lib";
import { CDK_CONTEXT } from "../../src/app/context";
import { AWS_REGION } from "../../src/config/regions";
import { createCheckLedger, type TCheckLedger } from "../../src/policy/ledger";
import { PlatformChecks } from "../../src/policy/packs";
import { residencyGuard } from "../../src/policy/residency/residency-guard";

export const TEST_ACCOUNT = "111111111111";

export const jakarta: StackProps = { env: { account: TEST_ACCOUNT, region: AWS_REGION.JAKARTA } };
export const singapore: StackProps = { env: { account: TEST_ACCOUNT, region: AWS_REGION.SINGAPORE } };
export const virginia: StackProps = { env: { account: TEST_ACCOUNT, region: AWS_REGION.N_VIRGINIA } };

export const testApp = (): App =>
	new App({
		outdir: mkdtempSync(join(tmpdir(), "cpk-test-")),
		context: { ...CDK_CONTEXT },
		analyticsReporting: false,
	});

export const guardedApp = (approvedRegions: ReadonlyArray<string> = [AWS_REGION.JAKARTA]): App => {
	const app = testApp();
	Aspects.of(app).add(residencyGuard({ approvedRegions: new Set(approvedRegions) }), {
		priority: AspectPriority.READONLY,
	});
	return app;
};

export const checkedApp = (production = false): { app: App; ledger: TCheckLedger } => {
	const app = testApp();
	const ledger = createCheckLedger();
	Validations.of(app).addPlugins(new PlatformChecks(app, ledger, () => production));
	return { app, ledger };
};

export const stackIn = (app: App, id: string, props: StackProps = jakarta): Stack =>
	new Stack(app, id, props);

export const synthesisError = (app: App): string => {
	try {
		app.synth();
		return "";
	} catch (error) {
		return error instanceof Error ? error.message : String(error);
	}
};
