import { A } from "@mobily/ts-belt";
import { CfnDeletionPolicy, type CfnResource, Stack } from "aws-cdk-lib";
import { CfnLoadBalancer } from "aws-cdk-lib/aws-elasticloadbalancingv2";
import { CfnDBCluster, CfnDBInstance } from "aws-cdk-lib/aws-rds";
import { NagRuleCompliance, type NagRuleResult } from "cdk-nag";
import { match } from "ts-pattern";

export type TProductionResolver = (node: CfnResource) => boolean;

export const STATEFUL_TYPES: ReadonlySet<string> = new Set([
	"AWS::RDS::DBInstance",
	"AWS::RDS::DBCluster",
	"AWS::S3::Bucket",
	"AWS::KMS::Key",
	"AWS::Logs::LogGroup",
	"AWS::SecretsManager::Secret",
	"AWS::ECR::Repository",
	"AWS::DynamoDB::Table",
	"AWS::EFS::FileSystem",
	"AWS::Backup::BackupVault",
]);

const KEEPING_POLICIES: ReadonlySet<string> = new Set([
	CfnDeletionPolicy.RETAIN,
	CfnDeletionPolicy.SNAPSHOT,
	CfnDeletionPolicy.RETAIN_EXCEPT_ON_CREATE,
]);

const DELETION_PROTECTION_ATTRIBUTE = "deletion_protection.enabled";
const TRUE_TEXT = "true";

const keeps = (policy: string | undefined): boolean => policy !== undefined && KEEPING_POLICIES.has(policy);

export const retainedInProduction =
	(isProduction: TProductionResolver) =>
	(node: CfnResource): NagRuleResult => {
		if (!(isProduction(node) && STATEFUL_TYPES.has(node.cfnResourceType))) {
			return NagRuleCompliance.NOT_APPLICABLE;
		}
		return keeps(node.cfnOptions.deletionPolicy) && keeps(node.cfnOptions.updateReplacePolicy)
			? NagRuleCompliance.COMPLIANT
			: NagRuleCompliance.NON_COMPLIANT;
	};

type TAttribute = { key?: string; value?: string };

const loadBalancerProtected = (balancer: CfnLoadBalancer): boolean => {
	const attributes = Stack.of(balancer).resolve(balancer.loadBalancerAttributes) as
		| ReadonlyArray<TAttribute>
		| undefined;
	return A.some(
		attributes ?? [],
		(attribute) => attribute.key === DELETION_PROTECTION_ATTRIBUTE && attribute.value === TRUE_TEXT,
	);
};

const protectedFlag = (node: CfnResource, value: unknown): boolean => Stack.of(node).resolve(value) === true;

export const deletionProtectionInProduction =
	(isProduction: TProductionResolver) =>
	(node: CfnResource): NagRuleResult => {
		if (!isProduction(node)) {
			return NagRuleCompliance.NOT_APPLICABLE;
		}
		const verdict = match(node)
			.when(
				(n): n is CfnDBInstance => n instanceof CfnDBInstance,
				(db) => protectedFlag(db, db.deletionProtection),
			)
			.when(
				(n): n is CfnDBCluster => n instanceof CfnDBCluster,
				(cluster) => protectedFlag(cluster, cluster.deletionProtection),
			)
			.when(
				(n): n is CfnLoadBalancer => n instanceof CfnLoadBalancer,
				(balancer) => loadBalancerProtected(balancer),
			)
			.otherwise(() => null);
		return match(verdict)
			.with(null, () => NagRuleCompliance.NOT_APPLICABLE)
			.with(true, () => NagRuleCompliance.COMPLIANT)
			.with(false, () => NagRuleCompliance.NON_COMPLIANT)
			.exhaustive();
	};
