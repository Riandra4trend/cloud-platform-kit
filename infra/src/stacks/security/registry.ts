import { RemovalPolicy, type Stack } from "aws-cdk-lib";
import { Repository, RepositoryEncryption, TagMutability } from "aws-cdk-lib/aws-ecr";
import type { IKey } from "aws-cdk-lib/aws-kms";
import { repositoryName } from "../../app/naming";
import type { TEnvironmentConfig } from "../../config/environment-config";

export const KEPT_IMAGES = 30;

export const createRepository = (stack: Stack, config: TEnvironmentConfig, opsKey: IKey): Repository =>
	new Repository(stack, "ServiceRepository", {
		repositoryName: repositoryName(config),
		imageScanOnPush: true,
		imageTagMutability: TagMutability.IMMUTABLE,
		encryption: RepositoryEncryption.KMS,
		encryptionKey: opsKey,
		lifecycleRules: [{ maxImageCount: KEPT_IMAGES }],
		removalPolicy: RemovalPolicy.RETAIN,
		emptyOnDelete: false,
	});
