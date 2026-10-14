import { A } from "@mobily/ts-belt";
import type { Stack } from "aws-cdk-lib";
import { Effect, ManagedPolicy, PolicyStatement } from "aws-cdk-lib/aws-iam";
import { resourcePrefix } from "../../app/naming";
import type { TEnvironmentConfig } from "../../config/environment-config";
import { RESOURCE_DESCRIPTION } from "../../messages/resources/message";

const ALL = "*";

export const GLOBAL_SERVICE_ACTIONS: ReadonlyArray<string> = [
	"iam:*",
	"sts:*",
	"cloudfront:*",
	"route53:*",
	"support:*",
	"health:*",
	"budgets:*",
	"ce:*",
	"shield:*",
	"globalaccelerator:*",
];

export const IDENTITY_ESCALATION_ACTIONS: ReadonlyArray<string> = [
	"iam:CreateUser",
	"iam:CreateAccessKey",
	"iam:CreateLoginProfile",
	"iam:UpdateLoginProfile",
	"iam:AttachUserPolicy",
	"iam:PutUserPolicy",
	"iam:PutRolePermissionsBoundary",
	"iam:DeleteRolePermissionsBoundary",
	"iam:PutUserPermissionsBoundary",
	"iam:DeleteUserPermissionsBoundary",
	"iam:CreatePolicyVersion",
	"iam:SetDefaultPolicyVersion",
	"organizations:*",
	"account:*",
];

export const AUDIT_TAMPERING_ACTIONS: ReadonlyArray<string> = [
	"cloudtrail:StopLogging",
	"cloudtrail:DeleteTrail",
	"cloudtrail:UpdateTrail",
	"cloudtrail:PutEventSelectors",
	"guardduty:DeleteDetector",
	"guardduty:UpdateDetector",
	"s3:PutBucketObjectLockConfiguration",
	"s3:BypassGovernanceRetention",
	"kms:ScheduleKeyDeletion",
	"kms:DisableKey",
	"kms:PutKeyPolicy",
	"ec2:DeleteFlowLogs",
];

export const createPermissionsBoundary = (stack: Stack, config: TEnvironmentConfig): ManagedPolicy =>
	new ManagedPolicy(stack, "PermissionsBoundary", {
		managedPolicyName: `${resourcePrefix(config)}-permissions-boundary`,
		description: RESOURCE_DESCRIPTION.PERMISSIONS_BOUNDARY,
		statements: [
			new PolicyStatement({ sid: "CeilingForGrantedPermissions", actions: [ALL], resources: [ALL] }),
			new PolicyStatement({
				sid: "DenyRegionsOutsideTheApprovedList",
				effect: Effect.DENY,
				notActions: [...GLOBAL_SERVICE_ACTIONS],
				resources: [ALL],
				conditions: {
					StringNotEquals: {
						"aws:RequestedRegion": A.map(config.approvedRegions, (approval) => approval.region),
					},
				},
			}),
			new PolicyStatement({
				sid: "DenyIdentityEscalation",
				effect: Effect.DENY,
				actions: [...IDENTITY_ESCALATION_ACTIONS],
				resources: [ALL],
			}),
			new PolicyStatement({
				sid: "DenyAuditTampering",
				effect: Effect.DENY,
				actions: [...AUDIT_TAMPERING_ACTIONS],
				resources: [ALL],
			}),
		],
	});
