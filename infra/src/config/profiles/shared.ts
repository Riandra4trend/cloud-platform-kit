import { APP_VERSION, REGION_BASIS } from "@cpk/contracts";
import { AWS_REGION, JAKARTA_AVAILABILITY_ZONES } from "../regions";
import { CDN_PRICE_CLASS } from "../schema";

export const PLACEHOLDER_CERTIFICATE_ID = "00000000-0000-0000-0000-000000000000";

export const loadBalancerCertificate = (account: string): string =>
	`arn:aws:acm:${AWS_REGION.JAKARTA}:${account}:certificate/${PLACEHOLDER_CERTIFICATE_ID}`;

export const SHARED_PROFILE = {
	region: AWS_REGION.JAKARTA,
	availabilityZones: [...JAKARTA_AVAILABILITY_ZONES],
	approvedRegions: [{ region: AWS_REGION.JAKARTA, basis: REGION_BASIS.DOMESTIC, reference: null }],
	tags: { project: "cloud-platform-kit", owner: "platform-team", costCenter: "platform-engineering" },
	edge: { priceClass: CDN_PRICE_CLASS.WITH_ASIA, certificateArn: null, domainNames: [] },
	githubRepository: "example-org/cloud-platform-kit",
	imageTag: APP_VERSION,
	collectorImage: "public.ecr.aws/aws-observability/aws-otel-collector:v0.47.0",
	rateLimitPerFiveMinutes: 2000,
	sloPeriodDays: 30,
} as const;
