# Runbook: rollback

How a bad release is undone, first by the platform on its own and then by a person. Like the deploy runbook, it describes the synthesized configuration and has not been rehearsed against a real account.

## What the platform does by itself

| Safeguard | Trigger | Result |
|---|---|---|
| ECS deployment circuit breaker | New tasks keep failing to start or to pass health checks | ECS stops the deployment and returns to the last steady task definition |
| Deployment alarm `cpk-<env>-deploy-guard-5m` | The 5-minute error ratio passes the fast-burn threshold (1.44% in production) while a deployment is in progress | ECS rolls the deployment back |
| Load balancer health check | `/health` fails 3 times in a row at a 15-second interval | The target leaves rotation and ECS replaces the task |
| Container health check | `node dist/healthcheck.mjs` fails 3 times after a 20-second start period | ECS replaces the task |
| CloudFormation | A stack update fails | CloudFormation restores the previous template on its own |

During a rollout, ECS keeps 100% of the desired tasks healthy and starts new ones beside them (up to 200%), so the old version serves traffic until the new one is proven. A task that receives `SIGTERM` reports `draining` from `/health`, stops accepting new connections, flushes its telemetry and exits once in-flight requests finish, or after a 10-second grace period; ECS allows 30 seconds before it stops the container.

## Decide what to roll back

| Symptom | Likely cause | Action |
|---|---|---|
| ECS shows a rollback event after a release | The new image fails or burns error budget | Leave the rollback in place, read the task logs, fix forward |
| Error budget burns after a release that ECS accepted | A defect that health checks do not catch | Roll back the image (below) |
| A stack update failed and CloudFormation rolled it back | A template or permission problem | Fix the change; nothing is left half-applied |
| An infrastructure change deployed but behaves badly | A setting in the change itself | Revert the commit and let the pipeline deploy it |
| Data is wrong or lost | Application defect or operator action | Do not roll back code first; follow [restore-drill.md](restore-drill.md) |

## Roll back the service image

The normal path is a revert on `main`. The pipeline builds, scans and deploys it through dev and staging to production, with the usual approval.

When waiting for the pipeline costs more than the risk of a manual deploy, redeploy the previous image tag. Tags are immutable and the registry keeps the last 30 images, so the previous `sha-<commit>` tag is still there:

```sh
CPK_STAGES=prod CPK_ACCOUNT_PROD=<account> CPK_CERTIFICATE_PROD=<certificate-arn> \
  CPK_IMAGE_TAG=sha-<previous-commit> npx cdk deploy "Prod/Compute"
```

The deploy still runs the residency guard and both policy packs. Afterwards, revert or fix `main`, because the next pipeline run deploys whatever `main` holds.

## Changes a redeploy cannot undo

- Data written by the application; use the restore drill instead
- A database engine upgrade that has already completed
- A KMS key scheduled for deletion; cancel the deletion within its 30-day window
- Objects under Object Lock; COMPLIANCE retention cannot be shortened by anyone, including the account root
- A resource replaced by a property change; stateful production resources are retained, so the old one still exists and must be reconnected by hand

## After a rollback

- Confirm `/health` reports the version you expect and the composite SLO alarms are back in `OK`
- Note in the change log what was rolled back, how and how much error budget the incident spent
- Add a test or a policy rule that would have caught the cause, so the same release fails before it ships next time
