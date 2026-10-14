# Status

**Prototype, version 0.1.0.** Everything below was last run on 2026-10-14 on Windows 11 with Node.js 24.19.0, aws-cdk-lib 2.271.0 and cdk-nag 3.0.2. Durations are from that machine and will differ elsewhere.

## Implemented

- Six stacks per environment (security, network, data, compute, edge, observability) for dev, staging and prod, typed by a Zod profile schema pinned to `ap-southeast-3`
- A data residency guard (RES1 to RES4) that fails synthesis and cannot be acknowledged
- cdk-nag `AwsSolutions` and the kit's `CPK` pack (encryption, customer-managed keys for personal data, mandatory tags, no public buckets, retention and deletion protection in production) on every stack, with a ledger of every outcome and a stale-acknowledgment audit
- An SLO library that plans multi-window, multi-burn-rate alerts from a target and synthesizes CloudWatch alarms, composites and an ECS deployment guard
- An optional cross-region recovery copy, off by default and refused until the region carries a transfer reference
- A reference Hono service with `/health`, `/ready`, a consent API, redacted JSON logs, OpenTelemetry traces and metrics, graceful shutdown and a non-root multi-stage Dockerfile
- GitHub Actions workflows for CI, `cdk diff`, image scanning and a gated deploy, plus a checker that enforces the delivery policy on them
- A local observability stack definition (collector, Prometheus, Jaeger, Grafana)
- The platform report, per-environment SVG diagrams and the static scorecard with overview, architecture, policy, resources, SLO, environments and cost views
- The Blueprint design tokens in code, shared by the scorecard and the diagrams

## Tested, and how

| Gate | Command | Result |
|---|---|---|
| Lint | `npm run lint` | Biome over 239 files with no findings; the repository rules over every tracked file with no violations; the workflow policy over 5 workflows with no findings |
| Types | `npm run typecheck` | No errors in the Node packages or the scorecard |
| Tests | `npm test` | 172 tests in 30 files, all passing, in about 62 seconds with two workers |
| Build | `npm run build` | 3 environments and 18 stacks synthesized with 571 recorded checks in about 8 seconds; the service bundle and the scorecard built |
| CDK CLI | `npx cdk synth --quiet` with no AWS credentials or config files | Succeeded in about 25 seconds; the manifest lists no missing context |
| Browser | `npm run e2e` | 4 Playwright tests in Chrome: every view of every environment without console errors, no horizontal scroll at 390 px, the policy empty state and the environment switch |
| Screenshots | `npm run screenshots` | 5 views captured at 1440x900 and reviewed |
| Compose | `npm run compose:config` | `docker compose config` accepts the file with the example environment |
| Service | `node service/dist/server.mjs` | `/health` answered 200 with version 0.1.0, a consent was recorded with 201, an invalid body got 422 with field details; every log line carried the version, and every request line the request ID and trace ID |

Tests by package:

| Package | Tests | What they cover |
|---|---|---|
| `infra` | 111 in 17 files | Offline synthesis and no lookups; profile rules; residency (every rule, fail-closed, not acknowledgeable); encryption with customer-managed keys; Multi-AZ and deletion protection only in production; WAF attached in the right mode; no public buckets; mandatory tags; cdk-nag and CPK results with reasons and no stale acknowledgments; compute, network and security settings; burn-rate math and alarms; the report; the diagram; the recovery profile; the local observability files |
| `service` | 24 in 5 files | Health and readiness, the consent API and its validation, the error envelope, logs and spans without personal data, configuration and graceful shutdown |
| `scorecard` | 17 in 4 files | Tokens equal to the Blueprint source, routing and formatting, report loading and its three error states, views and filters, the environment comparison |
| `blueprint` | 7 | Contrast of every text and status pair and the shape language |
| `ci` | 7 | Each workflow policy rule against good and bad examples, and the shipped workflows |
| `contracts` | 6 | Log lines, levels and redaction |

Policy results in the synthesized report:

| Environment | Resources | Checks recorded | Passed | Acknowledged with a reason | Failing |
|---|---|---|---|---|---|
| dev | 130 | 183 | 167 | 16 | 0 |
| staging | 131 | 184 | 168 | 16 | 0 |
| prod | 136 | 204 | 190 | 14 | 0 |

## Not validated

- Nothing has been deployed. CloudFormation has never created these stacks, so IAM and KMS key policies, service quotas and the availability of every feature in `ap-southeast-3` (GuardDuty runtime monitoring for Fargate, the TLS policy, the WAF managed groups) are unproven in a real account
- The GitHub Actions workflows have never run; they are parsed and checked by the local policy checker only
- The service image has never been built or scanned; the Dockerfile has been reviewed, not executed
- The compose stack has never been started, and the collector, Prometheus, Jaeger and Grafana configurations have not been loaded by the real software
- The CloudWatch alarm limits encoded in the SLO library follow the documented limits and pass the CloudFormation schema check; CloudWatch itself has not accepted them
- No restore drill has run, so every RPO and RTO in the restore runbook is a design value, not a measurement
- The recovery profile is synthesized and tested; no copy job has run
- There are no prices, so there is no cost estimate
- Accessibility is checked by contrast math, semantic roles in tests and the 390 px browser test; no screen reader session or manual audit has been done
- Only Chrome has rendered the scorecard

## Known limits

- The reference service keeps consents in memory, has no PostgreSQL client and no authentication; its readiness check only opens a TCP connection to the database
- One service and one database; there is no Aurora, queue or cache
- CloudFront has no web ACL and no access logs by decision; a custom domain needs a certificate in `us-east-1`
- The diagram draws the primary region only; the recovery stack is not drawn
- The cost model leaves out traffic-based charges, which the cost model document lists
- Workflow actions are pinned to release tags, not commit SHAs
- The GitHub OIDC provider and the GuardDuty detector exist once per account, so each environment needs its own account
- PostgreSQL logs are not exported to CloudWatch
- `cdk diff` on a pull request assumes the image of the base commit is the one deployed
- A copy destination passed in as a CloudFormation parameter is not resolved at synthesis, so RES4 cannot check its region
