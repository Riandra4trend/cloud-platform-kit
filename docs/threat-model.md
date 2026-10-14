# Threat model summary

A STRIDE pass over the production configuration, the delivery pipeline and the reference service. It names the controls that exist in code, where to find them, and what is left open. It is a summary for review, not a certification.

## Assets

- Personal data in PostgreSQL (consent records keyed by subject ID), its automated backups, snapshots and, when enabled, the cross-region copies
- The database credentials in Secrets Manager and the three customer-managed KMS keys
- The audit trail: CloudTrail logs in the Object Lock bucket
- The delivery path: the GitHub workflows, the OIDC deploy and diff roles, the CDK bootstrap roles and the image registry
- Logs and telemetry, which would carry personal data if nothing filtered them

## Trust boundaries

1. Internet to CloudFront (public static assets) and to the Application Load Balancer (the API)
2. Load balancer to the tasks in the private subnets
3. Tasks to the database in the isolated subnets, to AWS services through VPC endpoints and to the internet on port 443 through NAT
4. GitHub Actions to AWS through OIDC
5. People with console or CLI access to the accounts
6. The region boundary: anything that would put data outside `ap-southeast-3`

## Threats and controls

| Threat | Control | Where |
|---|---|---|
| Spoofing: someone else's workflow assumes the deploy role | OIDC trust pinned to the audience and to `repo:<repository>:environment:<deploy environment>`; the diff role accepts only pull request tokens and can assume only the read-only lookup role; no IAM user or access key exists | `infra/src/stacks/security/ci-identity.ts`, `infra/test/security.test.ts` |
| Tampering with audit logs | Multi-region trail with log file validation, KMS audit key, Object Lock in COMPLIANCE mode for 365 days in production; the permissions boundary denies stopping or changing the trail, GuardDuty and key deletion | `infra/src/stacks/security/audit-trail.ts`, `permissions-boundary.ts` |
| Tampering with the release | Trivy scan before any push, immutable image tags, scan on push, `npm ci` from the lockfile, production behind staging and behind the reviewers set on the GitHub `production` environment | `.github/workflows/`, `ci/src/rules.ts` |
| Repudiation | CloudTrail in every region, a request ID on every log line and in every error body, the version on every log line | `service/src/http/request-context.ts`, `contracts/src/logging/` |
| Information disclosure at rest | Customer-managed keys for personal and confidential data (CPK-ENC2), encryption declared on every data store (CPK-ENC1), no bucket that can become public (CPK-S3P1) | `infra/src/policy/rules/` |
| Information disclosure in transit | TLS forced by the database parameter group, HTTPS listener with `ELBSecurityPolicy-TLS13-1-2-PQ-2025-09`, HTTP redirected, CloudFront reading the bucket through origin access control | `infra/src/stacks/data/data-stack.ts`, `compute/load-balancer.ts`, `edge/edge-stack.ts` |
| Information disclosure in logs and telemetry | The logger redacts secrets, tokens, e-mail addresses, phone numbers and NIK values; the collector deletes client addresses, user agents, URLs, query strings and auth headers; WAF logs redact authorization and cookie headers | `contracts/src/logging/redact.ts`, `infra/src/stacks/compute/collector-config.ts`, `waf.ts` |
| Data leaving Indonesia | The residency guard fails synthesis for an unapproved region, an unverifiable copy destination or a non-public CloudFront origin | `infra/src/policy/residency/` |
| Denial of service | AWS WAF managed rule groups, a rate limit of 2,000 requests per client address per 5 minutes, autoscaling on CPU and requests, and the AWS Shield Standard protection every account gets | `infra/src/stacks/compute/waf.ts`, `compute-stack.ts` |
| Elevation of privilege inside AWS | A permissions boundary on every role the kit creates: no identity escalation, no regions outside the approved list, no audit tampering | `infra/src/stacks/security/permissions-boundary.ts` |
| Elevation from a compromised container | Non-root user `10001`, read-only root filesystem, no ECS Exec, a task role limited to X-Ray and the metrics log group, secrets injected by ECS rather than baked in | `infra/src/stacks/compute/task-definition.ts`, `service/Dockerfile` |
| Accidental or malicious deletion | Deletion protection on the production database and load balancer, retained stateful resources (CPK-DEL1, CPK-DEL2), termination protection on production stacks, a 30-day key deletion window | `infra/src/policy/rules/deletion-protection.ts` |
| Malformed or oversized input | Zod `strictObject` validation, a 16 KiB body limit, `415` for a non-JSON body and an error envelope without stack traces | `service/src/consents/`, `service/src/http/` |

## Residual risks

- The reference service has no authentication or authorization. Its consent API exists to demonstrate validation, logging and tracing; a real service must add both before it holds real data
- Tasks may reach any address on port 443 through NAT, which external APIs need but which is also an exfiltration path. There is no egress filtering or inspection
- CloudFront has neither a web ACL nor access logs, by decision (see the architecture decisions). It serves public static assets only
- Workflow actions are pinned to release tags, not commit SHAs, so a moved tag would change what runs; pin to SHAs before production use
- The guard sees only resources this CDK app defines. Resources created by hand or by other tools, and data the application itself sends to third parties, are outside its view
- PostgreSQL logs are not exported to CloudWatch and no database audit extension is configured
- Guardrails are per account. There are no organization service control policies, and GuardDuty is off in dev
- None of these controls has been exercised in a real account; see [status.md](status.md)
