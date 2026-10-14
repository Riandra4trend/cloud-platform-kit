import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CHECK_OUTCOME, ENVIRONMENT_NAME, REGION_BASIS } from "@cpk/contracts";
import { A, D } from "@mobily/ts-belt";
import { Match, Template } from "aws-cdk-lib/assertions";
import type { CloudAssembly } from "aws-cdk-lib/cx-api";
import { describe, expect, it } from "vitest";
import { buildPlatformApp, type TPlatformApp } from "../src/app/build-app";
import { recoveryVaultArn, STACK_ID, STAGE_ID } from "../src/app/naming";
import type { TEnvironmentInput } from "../src/config/environment-config";
import {
	CONFIG_ENV,
	loadEnvironments,
	PROFILES,
	parseEnvironment,
	recoveryReferenceVariable,
	recoveryRegionVariable,
} from "../src/config/load";
import {
	RECOVERY_COPY_RETENTION_DAYS,
	SINGAPORE_RECOVERY,
	withRecovery,
} from "../src/config/profiles/recovery";
import { AWS_REGION } from "../src/config/regions";
import { CONFIG_MESSAGE } from "../src/messages/config/message";
import { EInfraError } from "../src/platform/errors";
import { staleAcknowledgments } from "../src/policy/acknowledgment-audit";
import { RESIDENCY_RULE } from "../src/policy/residency/types";
import { BACKUP_SERVICE } from "../src/stacks/data/backup-plan";
import { assembly, report } from "./support/assembly";
import { synthesisError } from "./support/test-app";

const TRANSFER_REFERENCE = "synthetic-transfer-assessment-0001";

const platformFor = (input: TEnvironmentInput): TPlatformApp =>
	buildPlatformApp([parseEnvironment(input)], { outdir: mkdtempSync(join(tmpdir(), "cpk-recovery-")) });

const stackTemplate = (cloud: CloudAssembly, id: string): Template => {
	const stack = A.find(cloud.stacksRecursively, (artifact) => artifact.hierarchicalId === id);
	if (stack === undefined || stack === null) {
		throw new Error(id);
	}
	return Template.fromJSON(stack.template as Record<string, unknown>);
};

describe("cross-region recovery copy", () => {
	it("is off in every shipped profile, so no data leaves Jakarta by default", () => {
		expect(A.every(D.values(PROFILES), (profile) => profile.recovery === null)).toBe(true);
		const ids = A.map(assembly().stacksRecursively, (stack) => stack.hierarchicalId);
		expect(A.some(ids, (id) => id.endsWith(`/${STACK_ID.recovery}`))).toBe(false);
		A.forEach(report().environments, (environment) => {
			expect(environment.facts.recoveryRegion).toBeNull();
		});
	});

	it("adds a locked, encrypted vault in the recovery region and a daily copy of the database", () => {
		const prod = withRecovery(PROFILES.prod, SINGAPORE_RECOVERY, TRANSFER_REFERENCE);
		const platform = platformFor(prod);
		const cloud = platform.app.synth();
		const stage = STAGE_ID[ENVIRONMENT_NAME.PROD];
		const recoveryStack = A.find(
			cloud.stacksRecursively,
			(artifact) => artifact.hierarchicalId === `${stage}/${STACK_ID.recovery}`,
		);
		expect(recoveryStack?.environment.region).toBe(AWS_REGION.SINGAPORE);
		const recovery = stackTemplate(cloud, `${stage}/${STACK_ID.recovery}`);
		recovery.hasResourceProperties("AWS::Backup::BackupVault", {
			EncryptionKeyArn: Match.objectLike({ "Fn::GetAtt": Match.anyValue() }),
			LockConfiguration: { MinRetentionDays: RECOVERY_COPY_RETENTION_DAYS },
		});
		recovery.hasResource("AWS::Backup::BackupVault", { DeletionPolicy: "Retain" });
		recovery.hasResourceProperties("AWS::KMS::Key", { EnableKeyRotation: true });
		const data = stackTemplate(cloud, `${stage}/${STACK_ID.data}`);
		const config = parseEnvironment(prod);
		data.hasResourceProperties("AWS::Backup::BackupPlan", {
			BackupPlan: Match.objectLike({
				BackupPlanRule: [
					Match.objectLike({
						CopyActions: [
							{
								DestinationBackupVaultArn: recoveryVaultArn(config, AWS_REGION.SINGAPORE),
								Lifecycle: { DeleteAfterDays: RECOVERY_COPY_RETENTION_DAYS },
							},
						],
					}),
				],
			}),
		});
		data.hasResourceProperties("AWS::Backup::BackupSelection", Match.anyValue());
		data.hasResourceProperties("AWS::IAM::Role", {
			AssumeRolePolicyDocument: Match.objectLike({
				Statement: [Match.objectLike({ Principal: { Service: BACKUP_SERVICE } })],
			}),
			PermissionsBoundary: Match.anyValue(),
		});
		const entries = platform.ledger.entries();
		expect(A.filter(entries, (entry) => entry.outcome === CHECK_OUTCOME.FAIL)).toEqual([]);
		expect(staleAcknowledgments(platform.app, entries)).toEqual([]);
	});

	it("fails synthesis while the recovery region has no recorded transfer decision", () => {
		const unapproved = withRecovery(PROFILES.prod, SINGAPORE_RECOVERY, null);
		const error = synthesisError(platformFor(unapproved).app);
		expect(error).toContain(RESIDENCY_RULE.REGION_NOT_APPROVED);
		expect(error).toContain(RESIDENCY_RULE.COPY_OUTSIDE_REGION);
		expect(error).toContain(AWS_REGION.SINGAPORE);
	});

	it("refuses a recovery copy to the environment's own region", () => {
		const same = withRecovery(PROFILES.prod, { ...SINGAPORE_RECOVERY, region: AWS_REGION.JAKARTA }, null);
		expect(() => parseEnvironment(same)).toThrow(EInfraError);
		try {
			parseEnvironment(same);
		} catch (error) {
			expect(A.map((error as EInfraError).issues, (issue) => issue.message)).toContain(
				CONFIG_MESSAGE.RECOVERY_SAME_REGION,
			);
		}
	});

	it("turns the copy on from the environment, approving the region with its transfer reference", () => {
		const [prod] = loadEnvironments({
			[CONFIG_ENV.STAGES]: ENVIRONMENT_NAME.PROD,
			[recoveryRegionVariable(ENVIRONMENT_NAME.PROD)]: AWS_REGION.SINGAPORE,
			[recoveryReferenceVariable(ENVIRONMENT_NAME.PROD)]: TRANSFER_REFERENCE,
		});
		expect(prod?.recovery).toEqual(SINGAPORE_RECOVERY);
		expect(prod?.approvedRegions).toContainEqual({
			region: AWS_REGION.SINGAPORE,
			basis: REGION_BASIS.TRANSFER_APPROVED,
			reference: TRANSFER_REFERENCE,
		});
	});
});
