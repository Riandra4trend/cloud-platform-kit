# Runbook: deploy

How to stand up an environment for the first time and how a routine release reaches production. Nothing in this runbook has been executed against a real AWS account yet; treat the first run in each account as a rehearsal and record what differs in this file.

## Before the first deployment

You need, per environment:

- Its own AWS account; the OIDC provider and the GuardDuty detector are account-wide, so two environments must not share one
- An ACM certificate for the load balancer, issued in `ap-southeast-3`
- Administrator credentials for the one-time bootstrap, used from a workstation and never stored in GitHub
- A GitHub environment named `dev`, `staging` or `production`; give `production` required reviewers and limit it to the `main` branch

Set in the profile (`infra/src/config/profiles/`) and commit: `githubRepository`, the alert e-mail addresses and the tags. The shipped account IDs are synthetic and are replaced at synthesis time by `CPK_ACCOUNT_<ENV>`.

## One-time setup per account

1. Bootstrap the CDK in the region; add the recovery region too if the cross-region copy is on

   ```sh
   npx cdk bootstrap aws://<account>/ap-southeast-3
   ```

2. Deploy the security stack with administrator credentials. It creates the keys, the audit trail, the image registry, the permissions boundary and the GitHub OIDC roles that CI uses from then on

   ```sh
   CPK_STAGES=prod CPK_ACCOUNT_PROD=<account> CPK_CERTIFICATE_PROD=<certificate-arn> \
     npx cdk deploy "Prod/Security"
   ```

3. Add the environment variables in GitHub, under the matching environment

   | Variable | Value |
   |---|---|
   | `AWS_DEPLOY_ROLE_ARN` | `arn:aws:iam::<account>:role/cpk-<env>-github-deploy` |
   | `AWS_ACCOUNT_ID` | The account ID |
   | `LOAD_BALANCER_CERTIFICATE_ARN` | The certificate ARN |

4. For pull request diffs, add repository variables `AWS_DIFF_ROLE_ARN_STAGING` and `AWS_DIFF_ROLE_ARN_PROD` (`cpk-<env>-github-diff`), `AWS_ACCOUNT_ID_STAGING`, `AWS_ACCOUNT_ID_PROD`, `LOAD_BALANCER_CERTIFICATE_ARN_STAGING` and `LOAD_BALANCER_CERTIFICATE_ARN_PROD`
5. Confirm the SNS subscription e-mail that each alert address receives after the observability stack deploys

## Routine release

Merging to `main` starts `deploy.yml`, which deploys dev, then staging, then production. For each environment, `deploy-environment.yml`:

1. Assumes the environment's deploy role through GitHub OIDC; no AWS key exists anywhere
2. Deploys the security stack first, so the registry exists before the image is pushed
3. Builds the service image tagged `sha-<commit>` and scans it with Trivy; a fixable critical or high finding stops the release
4. Pushes the image only if that tag is not already in the registry, because tags are immutable
5. Runs `cdk deploy "<Stage>/*"`, which synthesizes with the residency guard and both policy packs, so a release that breaks a rule never reaches CloudFormation

Production waits for a reviewer in the `production` environment. Approve only after the staging run is green and its `/health` reports the commit's version.

## Check a deployment

- `GET https://<load balancer or domain>/health` returns `200` with the expected `version`
- In ECS, the service reaches a steady state with the desired task count and no rollback event
- The composite alarms `cpk-<env>-slo-page` and `cpk-<env>-slo-ticket` and the deployment guard `cpk-<env>-deploy-guard-5m` are in `OK`
- The `cpk-<env>-reference-service` dashboard shows requests and no 5xx spike
- CloudTrail is logging and GuardDuty, where the profile turns it on, shows an enabled detector

If ECS rolls the release back on its own, follow [rollback.md](rollback.md) to find out why before releasing again.

## Deploy from a workstation

Only when the pipeline is unavailable, and with the same checks:

```sh
npm ci
npm run check
CPK_STAGES=staging CPK_ACCOUNT_STAGING=<account> CPK_CERTIFICATE_STAGING=<certificate-arn> \
  CPK_IMAGE_TAG=sha-<commit> npx cdk deploy "Staging/*"
```

The image for that tag must already be in the registry. Record who deployed, from which commit and why in the incident or change log.
