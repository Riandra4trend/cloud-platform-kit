import { A, G } from "@mobily/ts-belt";
import { type CfnResource, Stack } from "aws-cdk-lib";
import { CfnBackupPlan } from "aws-cdk-lib/aws-backup";
import { CfnGlobalTable } from "aws-cdk-lib/aws-dynamodb";
import { CfnSubscriptionFilter } from "aws-cdk-lib/aws-logs";
import { CfnBucket } from "aws-cdk-lib/aws-s3";
import { match } from "ts-pattern";
import { RESIDENCY_MESSAGE } from "../../messages/policy/rules";
import {
	ARN_PREFIX,
	ARN_REGION_INDEX,
	RESIDENCY_RULE,
	type TResidencyPolicy,
	type TResidencyViolation,
} from "./types";

type TDestination = { kind: "arn"; value: unknown } | { kind: "region"; value: unknown };

const ARN_DESTINATION = "arn" as const;
const REGION_DESTINATION = "region" as const;

const arnDestinations = (values: ReadonlyArray<unknown>): ReadonlyArray<TDestination> =>
	A.map(values, (value) => ({ kind: ARN_DESTINATION, value }));

const backupCopyTargets = (plan: CfnBackupPlan): ReadonlyArray<TDestination> => {
	const resolved = Stack.of(plan).resolve(plan.backupPlan) as {
		backupPlanRule?: ReadonlyArray<{ copyActions?: ReadonlyArray<{ destinationBackupVaultArn?: unknown }> }>;
	};
	return arnDestinations(
		A.flat(
			A.map(resolved.backupPlanRule ?? [], (rule) =>
				A.map(rule.copyActions ?? [], (copy) => copy.destinationBackupVaultArn),
			),
		),
	);
};

const replicationTargets = (bucket: CfnBucket): ReadonlyArray<TDestination> => {
	const resolved = Stack.of(bucket).resolve(bucket.replicationConfiguration) as
		| { rules?: ReadonlyArray<{ destination?: { bucket?: unknown } }> }
		| undefined;
	return arnDestinations(A.map(resolved?.rules ?? [], (rule) => rule.destination?.bucket));
};

const globalTableReplicas = (table: CfnGlobalTable): ReadonlyArray<TDestination> => {
	const replicas = Stack.of(table).resolve(table.replicas) as ReadonlyArray<{ region?: unknown }>;
	return A.map(replicas ?? [], (replica) => ({ kind: REGION_DESTINATION, value: replica.region }));
};

export const copyDestinations = (node: CfnResource): ReadonlyArray<TDestination> =>
	match(node)
		.when((n): n is CfnBackupPlan => n instanceof CfnBackupPlan, backupCopyTargets)
		.when((n): n is CfnBucket => n instanceof CfnBucket, replicationTargets)
		.when((n): n is CfnGlobalTable => n instanceof CfnGlobalTable, globalTableReplicas)
		.when(
			(n): n is CfnSubscriptionFilter => n instanceof CfnSubscriptionFilter,
			(filter) => arnDestinations([Stack.of(filter).resolve(filter.destinationArn)]),
		)
		.otherwise(() => []);

const regionOfArn = (arn: string): string | null => {
	const region = arn.split(":")[ARN_REGION_INDEX] ?? "";
	return region === "" ? null : region;
};

const destinationRegion = (destination: TDestination): string | null | undefined =>
	match(destination)
		.when(
			(d) => !G.isString(d.value),
			() => undefined,
		)
		.with({ kind: REGION_DESTINATION }, (d) => d.value as string)
		.otherwise((d) => ((d.value as string).startsWith(ARN_PREFIX) ? regionOfArn(d.value as string) : null));

const violationFor =
	(policy: TResidencyPolicy) =>
	(destination: TDestination): TResidencyViolation | undefined =>
		match(destinationRegion(destination))
			.with(undefined, () => undefined)
			.with(null, () => ({
				rule: RESIDENCY_RULE.COPY_OUTSIDE_REGION,
				message: RESIDENCY_MESSAGE.COPY_UNVERIFIABLE,
			}))
			.when(
				(region) => policy.approvedRegions.has(region),
				() => undefined,
			)
			.otherwise((region) => ({
				rule: RESIDENCY_RULE.COPY_OUTSIDE_REGION,
				message: `${RESIDENCY_MESSAGE.COPY_OUTSIDE_REGION} (${region})`,
			}));

export const copyViolations = (
	node: CfnResource,
	policy: TResidencyPolicy,
): ReadonlyArray<TResidencyViolation> => A.filterMap(copyDestinations(node), violationFor(policy));
