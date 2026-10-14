import { A } from "@mobily/ts-belt";
import { Duration, type Stack } from "aws-cdk-lib";
import { OidcProviderNative, PolicyStatement, Role, WebIdentityPrincipal } from "aws-cdk-lib/aws-iam";
import { repositoryName, resourcePrefix } from "../../app/naming";
import type { TEnvironmentConfig } from "../../config/environment-config";
import { RESOURCE_DESCRIPTION } from "../../messages/resources/message";

export type TCiIdentity = {
	provider: OidcProviderNative;
	deployRole: Role;
	diffRole: Role;
};

export const GITHUB_OIDC = {
	URL: "https://token.actions.githubusercontent.com",
	HOST: "token.actions.githubusercontent.com",
	AUDIENCE: "sts.amazonaws.com",
} as const;

export const CDK_BOOTSTRAP_QUALIFIER = "hnb659fds";

export const BOOTSTRAP_ROLE = {
	DEPLOY: "deploy-role",
	FILE_PUBLISHING: "file-publishing-role",
	IMAGE_PUBLISHING: "image-publishing-role",
	LOOKUP: "lookup-role",
} as const;
type TBootstrapRole = (typeof BOOTSTRAP_ROLE)[keyof typeof BOOTSTRAP_ROLE];

const SESSION_LENGTH = Duration.hours(1);
const ALL = "*";

const ECR_PUSH_ACTIONS = [
	"ecr:BatchCheckLayerAvailability",
	"ecr:BatchGetImage",
	"ecr:CompleteLayerUpload",
	"ecr:DescribeImages",
	"ecr:InitiateLayerUpload",
	"ecr:PutImage",
	"ecr:UploadLayerPart",
];

export const bootstrapRoleArn = (stack: Stack, role: TBootstrapRole): string =>
	`arn:${stack.partition}:iam::${stack.account}:role/cdk-${CDK_BOOTSTRAP_QUALIFIER}-${role}-${stack.account}-${stack.region}`;

export const githubSubject = {
	environment: (repository: string, environment: string): string =>
		`repo:${repository}:environment:${environment}`,
	pullRequest: (repository: string): string => `repo:${repository}:pull_request`,
};

const trustGithub = (provider: OidcProviderNative, subject: string): WebIdentityPrincipal =>
	new WebIdentityPrincipal(provider.oidcProviderArn, {
		StringEquals: {
			[`${GITHUB_OIDC.HOST}:aud`]: GITHUB_OIDC.AUDIENCE,
			[`${GITHUB_OIDC.HOST}:sub`]: subject,
		},
	});

export const createCiIdentity = (stack: Stack, config: TEnvironmentConfig): TCiIdentity => {
	const prefix = resourcePrefix(config);
	const repository = config.security.githubRepository;
	const provider = new OidcProviderNative(stack, "GithubOidcProvider", {
		url: GITHUB_OIDC.URL,
		clientIds: [GITHUB_OIDC.AUDIENCE],
	});
	const deployRole = new Role(stack, "GithubDeployRole", {
		roleName: `${prefix}-github-deploy`,
		description: RESOURCE_DESCRIPTION.DEPLOY_ROLE,
		assumedBy: trustGithub(
			provider,
			githubSubject.environment(repository, config.security.deployEnvironment),
		),
		maxSessionDuration: SESSION_LENGTH,
	});
	deployRole.addToPolicy(
		new PolicyStatement({
			sid: "AssumeCdkBootstrapRoles",
			actions: ["sts:AssumeRole", "sts:TagSession"],
			resources: [
				...A.map(
					[
						BOOTSTRAP_ROLE.DEPLOY,
						BOOTSTRAP_ROLE.FILE_PUBLISHING,
						BOOTSTRAP_ROLE.IMAGE_PUBLISHING,
						BOOTSTRAP_ROLE.LOOKUP,
					],
					(role) => bootstrapRoleArn(stack, role),
				),
			],
		}),
	);
	deployRole.addToPolicy(
		new PolicyStatement({
			sid: "PushTheServiceImage",
			actions: ECR_PUSH_ACTIONS,
			resources: [
				`arn:${stack.partition}:ecr:${stack.region}:${stack.account}:repository/${repositoryName(config)}`,
			],
		}),
	);
	deployRole.addToPolicy(
		new PolicyStatement({
			sid: "LogInToTheRegistry",
			actions: ["ecr:GetAuthorizationToken"],
			resources: [ALL],
		}),
	);
	const diffRole = new Role(stack, "GithubDiffRole", {
		roleName: `${prefix}-github-diff`,
		description: RESOURCE_DESCRIPTION.DIFF_ROLE,
		assumedBy: trustGithub(provider, githubSubject.pullRequest(repository)),
		maxSessionDuration: SESSION_LENGTH,
	});
	diffRole.addToPolicy(
		new PolicyStatement({
			sid: "AssumeOnlyTheLookupRole",
			actions: ["sts:AssumeRole"],
			resources: [bootstrapRoleArn(stack, BOOTSTRAP_ROLE.LOOKUP)],
		}),
	);
	return { provider, deployRole, diffRole };
};
