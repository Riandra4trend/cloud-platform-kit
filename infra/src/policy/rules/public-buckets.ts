import { A, D, G } from "@mobily/ts-belt";
import { type CfnResource, Stack } from "aws-cdk-lib";
import { CfnBucket, CfnBucketPolicy } from "aws-cdk-lib/aws-s3";
import { NagRuleCompliance, type NagRuleResult } from "cdk-nag";
import { match } from "ts-pattern";

const PUBLIC_ACLS: ReadonlySet<string> = new Set(["PublicRead", "PublicReadWrite", "AuthenticatedRead"]);
const BLOCK_FLAGS = [
	"blockPublicAcls",
	"blockPublicPolicy",
	"ignorePublicAcls",
	"restrictPublicBuckets",
] as const;
const EVERYONE = "*";
const ALLOW = "Allow";

type TStatement = { Effect?: string; Principal?: unknown; Condition?: unknown };

const isEveryone = (principal: unknown): boolean =>
	match(principal)
		.when(G.isString, (value) => value === EVERYONE)
		.when(G.isArray, (values) => A.some(values as ReadonlyArray<unknown>, isEveryone))
		.when(G.isObject, (record) => A.some(D.values(record as Record<string, unknown>), isEveryone))
		.otherwise(() => false);

export const grantsEveryone = (statement: TStatement): boolean =>
	statement.Effect === ALLOW && isEveryone(statement.Principal) && statement.Condition === undefined;

const bucketIsPrivate = (bucket: CfnBucket): boolean => {
	const block = Stack.of(bucket).resolve(bucket.publicAccessBlockConfiguration) as
		| Partial<Record<(typeof BLOCK_FLAGS)[number], boolean>>
		| undefined;
	const allBlocked = A.every(BLOCK_FLAGS, (flag) => block?.[flag] === true);
	const acl = bucket.accessControl;
	return (
		allBlocked && bucket.websiteConfiguration === undefined && (acl === undefined || !PUBLIC_ACLS.has(acl))
	);
};

const policyIsPrivate = (policy: CfnBucketPolicy): boolean => {
	const document = Stack.of(policy).resolve(policy.policyDocument) as {
		Statement?: ReadonlyArray<TStatement>;
	};
	return !A.some(document.Statement ?? [], grantsEveryone);
};

export const noPublicBuckets = (node: CfnResource): NagRuleResult =>
	match(node)
		.when(
			(n): n is CfnBucket => n instanceof CfnBucket,
			(bucket) => (bucketIsPrivate(bucket) ? NagRuleCompliance.COMPLIANT : NagRuleCompliance.NON_COMPLIANT),
		)
		.when(
			(n): n is CfnBucketPolicy => n instanceof CfnBucketPolicy,
			(policy) => (policyIsPrivate(policy) ? NagRuleCompliance.COMPLIANT : NagRuleCompliance.NON_COMPLIANT),
		)
		.otherwise(() => NagRuleCompliance.NOT_APPLICABLE);
