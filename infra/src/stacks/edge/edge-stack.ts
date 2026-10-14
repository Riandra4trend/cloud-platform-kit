import { DATA_CLASSIFICATION, RESOURCE_CATEGORY } from "@cpk/contracts";
import { RemovalPolicy, type Stack } from "aws-cdk-lib";
import { Certificate } from "aws-cdk-lib/aws-certificatemanager";
import {
	AllowedMethods,
	CachePolicy,
	Distribution,
	HttpVersion,
	type PriceClass,
	ResponseHeadersPolicy,
	SecurityPolicyProtocol,
	ViewerProtocolPolicy,
} from "aws-cdk-lib/aws-cloudfront";
import { S3BucketOrigin } from "aws-cdk-lib/aws-cloudfront-origins";
import { BlockPublicAccess, Bucket, BucketEncryption, ObjectOwnership } from "aws-cdk-lib/aws-s3";
import type { Construct } from "constructs";
import { createPlatformStack } from "../../app/stack-props";
import { classify } from "../../app/tags";
import type { TEnvironmentConfig } from "../../config/environment-config";
import { ACKNOWLEDGMENT } from "../../messages/policy/acknowledgments";
import { RESOURCE_DESCRIPTION } from "../../messages/resources/message";
import { acknowledge } from "../../policy/acknowledge";
import { importAccessLogsBucket } from "../security/access-logs";

export type TEdgeStack = {
	stack: Stack;
	bucket: Bucket;
	distribution: Distribution;
};

const ROOT_OBJECT = "index.html";
const ACCESS_LOG_PREFIX = "static-assets/";

const createCertificate = (
	stack: Stack,
	config: TEnvironmentConfig,
): ReturnType<typeof Certificate.fromCertificateArn> | undefined =>
	config.edge.certificateArn === null
		? undefined
		: Certificate.fromCertificateArn(stack, "EdgeCertificate", config.edge.certificateArn);

export const createEdgeStack = (scope: Construct, config: TEnvironmentConfig): TEdgeStack => {
	const stack = createPlatformStack(scope, config, RESOURCE_CATEGORY.EDGE, DATA_CLASSIFICATION.PUBLIC);
	const bucket = new Bucket(stack, "StaticAssets", {
		encryption: BucketEncryption.S3_MANAGED,
		blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
		enforceSSL: true,
		versioned: true,
		objectOwnership: ObjectOwnership.BUCKET_OWNER_ENFORCED,
		serverAccessLogsBucket: importAccessLogsBucket(stack, config),
		serverAccessLogsPrefix: ACCESS_LOG_PREFIX,
		removalPolicy: RemovalPolicy.RETAIN,
	});
	classify(bucket, DATA_CLASSIFICATION.PUBLIC);
	acknowledge(bucket, ACKNOWLEDGMENT.ACCESS_LOGS_POLICY_IN_SECURITY_STACK);
	const certificate = createCertificate(stack, config);
	const distribution = new Distribution(stack, "Distribution", {
		comment: `${config.name} ${RESOURCE_DESCRIPTION.STATIC_ASSETS}`,
		defaultRootObject: ROOT_OBJECT,
		priceClass: config.edge.priceClass as PriceClass,
		httpVersion: HttpVersion.HTTP2_AND_3,
		enableIpv6: true,
		certificate,
		domainNames: certificate === undefined ? undefined : [...config.edge.domainNames],
		minimumProtocolVersion: certificate === undefined ? undefined : SecurityPolicyProtocol.TLS_V1_2_2021,
		enableLogging: false,
		defaultBehavior: {
			origin: S3BucketOrigin.withOriginAccessControl(bucket),
			viewerProtocolPolicy: ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
			allowedMethods: AllowedMethods.ALLOW_GET_HEAD,
			cachePolicy: CachePolicy.CACHING_OPTIMIZED,
			responseHeadersPolicy: ResponseHeadersPolicy.SECURITY_HEADERS,
			compress: true,
		},
	});
	acknowledge(
		distribution,
		ACKNOWLEDGMENT.EDGE_LOGS_OUTSIDE_REGION,
		ACKNOWLEDGMENT.EDGE_GEO_RESTRICTION,
		ACKNOWLEDGMENT.EDGE_WAF_IN_US_EAST_1,
	);
	if (certificate === undefined) {
		acknowledge(distribution, ACKNOWLEDGMENT.EDGE_DEFAULT_CERTIFICATE);
	}
	return { stack, bucket, distribution };
};
