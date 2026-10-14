import { CfnScalableTarget, CfnScalingPolicy } from "aws-cdk-lib/aws-applicationautoscaling";
import { CfnBackupPlan, CfnBackupVault } from "aws-cdk-lib/aws-backup";
import { CfnDistribution } from "aws-cdk-lib/aws-cloudfront";
import { CfnTrail } from "aws-cdk-lib/aws-cloudtrail";
import { CfnAlarm, CfnCompositeAlarm } from "aws-cdk-lib/aws-cloudwatch";
import {
	CfnNatGateway,
	CfnSecurityGroup,
	CfnSecurityGroupIngress,
	CfnSubnet,
	CfnVPCEndpoint,
} from "aws-cdk-lib/aws-ec2";
import { CfnRepository } from "aws-cdk-lib/aws-ecr";
import { CfnService, CfnTaskDefinition } from "aws-cdk-lib/aws-ecs";
import { CfnLoadBalancer, CfnTargetGroup } from "aws-cdk-lib/aws-elasticloadbalancingv2";
import { CfnDetector } from "aws-cdk-lib/aws-guardduty";
import { CfnRole } from "aws-cdk-lib/aws-iam";
import { CfnKey } from "aws-cdk-lib/aws-kms";
import { CfnLogGroup } from "aws-cdk-lib/aws-logs";
import { CfnDBInstance } from "aws-cdk-lib/aws-rds";
import { CfnBucket } from "aws-cdk-lib/aws-s3";
import { CfnSecret } from "aws-cdk-lib/aws-secretsmanager";
import { CfnTopic } from "aws-cdk-lib/aws-sns";
import { CfnWebACL, CfnWebACLAssociation } from "aws-cdk-lib/aws-wafv2";

export const CFN_TYPE = {
	ALARM: CfnAlarm.CFN_RESOURCE_TYPE_NAME,
	BACKUP_PLAN: CfnBackupPlan.CFN_RESOURCE_TYPE_NAME,
	BACKUP_VAULT: CfnBackupVault.CFN_RESOURCE_TYPE_NAME,
	BUCKET: CfnBucket.CFN_RESOURCE_TYPE_NAME,
	COMPOSITE_ALARM: CfnCompositeAlarm.CFN_RESOURCE_TYPE_NAME,
	DB_INSTANCE: CfnDBInstance.CFN_RESOURCE_TYPE_NAME,
	DETECTOR: CfnDetector.CFN_RESOURCE_TYPE_NAME,
	DISTRIBUTION: CfnDistribution.CFN_RESOURCE_TYPE_NAME,
	ECS_SERVICE: CfnService.CFN_RESOURCE_TYPE_NAME,
	ENDPOINT: CfnVPCEndpoint.CFN_RESOURCE_TYPE_NAME,
	INGRESS: CfnSecurityGroupIngress.CFN_RESOURCE_TYPE_NAME,
	KEY: CfnKey.CFN_RESOURCE_TYPE_NAME,
	LOAD_BALANCER: CfnLoadBalancer.CFN_RESOURCE_TYPE_NAME,
	LOG_GROUP: CfnLogGroup.CFN_RESOURCE_TYPE_NAME,
	NAT_GATEWAY: CfnNatGateway.CFN_RESOURCE_TYPE_NAME,
	REPOSITORY: CfnRepository.CFN_RESOURCE_TYPE_NAME,
	ROLE: CfnRole.CFN_RESOURCE_TYPE_NAME,
	SCALABLE_TARGET: CfnScalableTarget.CFN_RESOURCE_TYPE_NAME,
	SCALING_POLICY: CfnScalingPolicy.CFN_RESOURCE_TYPE_NAME,
	SECRET: CfnSecret.CFN_RESOURCE_TYPE_NAME,
	SECURITY_GROUP: CfnSecurityGroup.CFN_RESOURCE_TYPE_NAME,
	SUBNET: CfnSubnet.CFN_RESOURCE_TYPE_NAME,
	TARGET_GROUP: CfnTargetGroup.CFN_RESOURCE_TYPE_NAME,
	TASK_DEFINITION: CfnTaskDefinition.CFN_RESOURCE_TYPE_NAME,
	TOPIC: CfnTopic.CFN_RESOURCE_TYPE_NAME,
	TRAIL: CfnTrail.CFN_RESOURCE_TYPE_NAME,
	WEB_ACL: CfnWebACL.CFN_RESOURCE_TYPE_NAME,
	WEB_ACL_ASSOCIATION: CfnWebACLAssociation.CFN_RESOURCE_TYPE_NAME,
} as const;

export const CFN_PROPERTY = {
	TAGS: "Tags",
	MULTI_AZ: "MultiAZ",
	DELETION_PROTECTION: "DeletionProtection",
	INSTANCE_CLASS: "DBInstanceClass",
	ENGINE: "Engine",
	ENGINE_VERSION: "EngineVersion",
	ALLOCATED_STORAGE: "AllocatedStorage",
	BACKUP_RETENTION: "BackupRetentionPeriod",
	STORAGE_ENCRYPTED: "StorageEncrypted",
	RETENTION_DAYS: "RetentionInDays",
	KMS_KEY: "KmsKeyId",
	SERVICE_NAME: "ServiceName",
	ENDPOINT_TYPE: "VpcEndpointType",
	SUBNET_IDS: "SubnetIds",
	AVAILABILITY_ZONE: "AvailabilityZone",
} as const;

export const ENDPOINT_TYPE = { INTERFACE: "Interface", GATEWAY: "Gateway" } as const;

export const SCALING_METRIC = {
	CPU: "ECSServiceAverageCPUUtilization",
	REQUESTS: "ALBRequestCountPerTarget",
} as const;

export const LOAD_BALANCER_ATTRIBUTE = {
	DELETION_PROTECTION: "deletion_protection.enabled",
	ACCESS_LOGS: "access_logs.s3.enabled",
	DROP_INVALID_HEADERS: "routing.http.drop_invalid_header_fields.enabled",
} as const;

export const VERSIONING_ENABLED = "Enabled";
