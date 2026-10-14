# Cloud Platform Kit

An AWS CDK v2 kit in TypeScript for running a containerized service in Asia Pacific (Jakarta), `ap-southeast-3`, with the controls a regulated Indonesian workload needs written as code: a data residency guard that fails synthesis, cdk-nag plus the kit's own policy pack on every stack, multi-window burn-rate SLO alarms, keyless delivery from GitHub Actions and a reference service that logs and traces without leaking personal data.

Status: **prototype**. Everything here synthesizes, tests and builds offline. Nothing has been deployed to an AWS account; [docs/status.md](docs/status.md) separates what is verified from what is not.

![Platform scorecard for the production environment](docs/screenshots/01-platform-scorecard.png)

## What is in the box

| Path | Holds |
|---|---|
| `infra/` | The CDK app: six stacks per environment (security, network, data, compute, edge, observability), an optional recovery stack, the residency guard, the policy packs, the SLO library, the platform report and the diagram generator |
| `service/` | The reference Hono service: `/health` with the version, `/ready`, a consent-record API, JSON logs with redaction, OpenTelemetry traces and metrics, and a non-root multi-stage `Dockerfile` |
| `scorecard/` | A static React page that renders the synthesized resources, policy results, residency, SLO alarms, environment differences and the cost model |
| `contracts/` | The product version, the platform report schema (Zod) and the structured logger shared by every package |
| `blueprint/` | The Blueprint design tokens, status glyphs and contrast checks used by the scorecard and the diagrams |
| `ci/` | A checker that holds the GitHub Actions workflows to the delivery policy |
| `.github/workflows/` | CI, `cdk diff` on pull requests, image build and scan, and the gated deploy to dev, staging and production |
| `observability/`, `docker-compose.observability.yml` | A local collector, Prometheus, Jaeger and Grafana definition, validated with `docker compose config` only |
| `docs/` | Architecture, SLO math, design system, status, cost model, threat model, runbooks, the generated diagram and the screenshots |

## Quick start

You need Node.js 24 and npm. Docker is only used to validate the compose file, and Google Chrome is only used by the browser tests and the screenshots.

```sh
npm ci
npm run synth              # synthesizes dev, staging and prod with no AWS credentials
npm test                   # every unit, assertion and component test, two workers at most
npm run build              # synth, bundle the service, build the scorecard
npm run preview:scorecard  # serves the scorecard on http://127.0.0.1:4174
```

`npm run synth` writes the CloudFormation templates to `infra/cdk.out`, the platform report and per-environment diagrams to `scorecard/public/data`, and the production diagram to `docs/architecture.svg`. It never calls AWS: availability zones come from the profiles, not from lookups.

To run the reference service locally, copy `.env.example` to `.env` and run `npm run dev:service`, then open `http://127.0.0.1:8080/health`.

## Commands

Every command is an npm script, and the `Makefile` maps each target to the script of the same purpose for machines that have `make`.

| make | npm | What it does |
|---|---|---|
| `make check` | `npm run check` | Lint, typecheck and test |
| `make lint` | `npm run lint` | Biome, the repository writing rules and the workflow policy checker |
| `make typecheck` | `npm run typecheck` | Type-checks the Node packages and the scorecard |
| `make test` | `npm test` | Vitest with at most two workers |
| `make synth` | `npm run synth` | Offline synthesis, the platform report and the diagrams |
| `make cdk-synth` | `npm run cdk:synth` | The same app through the CDK CLI, still without credentials |
| `make build` | `npm run build` | Synthesis, the service bundle and the scorecard build |
| `make e2e` | `npm run e2e` | Browser smoke tests against the built scorecard |
| `make screenshots` | `npm run screenshots` | Recaptures `docs/screenshots` at 1440x900 |
| `make compose-config` | `npm run compose:config` | Validates the local observability stack without starting it |
| `make ci` | `npm run ci` | What CI runs before the CDK CLI synth |

`make help` lists every target.

## Configuration

The three profiles live in `infra/src/config/profiles/` and are validated by a Zod schema that pins the region to `ap-southeast-3` and refuses an unsafe production profile (single-AZ database, no deletion protection, fewer than three NAT gateways, fewer than two tasks or a GOVERNANCE-mode audit lock). The shipped account IDs are synthetic. Real values come from the environment at synthesis time:

| Variable | Effect |
|---|---|
| `CPK_STAGES` | Comma-separated environments to synthesize; all three when empty |
| `CPK_IMAGE_TAG` | The service image tag the task definition points at |
| `CPK_ACCOUNT_DEV`, `CPK_ACCOUNT_STAGING`, `CPK_ACCOUNT_PROD` | The AWS account per environment |
| `CPK_CERTIFICATE_DEV`, `CPK_CERTIFICATE_STAGING`, `CPK_CERTIFICATE_PROD` | The ACM certificate ARN for the load balancer, issued in `ap-southeast-3` |
| `CPK_RECOVERY_REGION_<ENV>` | Turns on the cross-region recovery copy for that environment |
| `CPK_RECOVERY_REFERENCE_<ENV>` | The reference of the recorded transfer decision that approves the recovery region; without it synthesis fails |

The service reads `APP_ENV`, `PORT`, `LOG_LEVEL`, `DB_HOST`, `DB_PORT` and the standard `OTEL_*` variables; `.env.example` lists them with placeholder values. Secrets never go in files.

## Documentation

- [Architecture](docs/architecture.md): the stacks, the residency guard, the policy pipeline, delivery and the report
- [SLO alarms](docs/slo.md): the burn-rate math and how the library turns a target into CloudWatch alarms
- [Design system](docs/design-system.md): Blueprint tokens, shape language, components and accessibility
- [Status](docs/status.md): what is implemented, what is tested and how, and what is not validated
- [Cost model](docs/cost-model.md): how monthly usage is computed and how the owner prices it
- [Threat model](docs/threat-model.md): assets, trust boundaries, threats and the controls that answer them
- Runbooks: [deploy](docs/runbooks/deploy.md), [rollback](docs/runbooks/rollback.md) and [restore drill](docs/runbooks/restore-drill.md)
- [AGENTS.md](AGENTS.md): the rules for anyone, person or agent, who changes this repository

## Version

The root `package.json` version (0.1.0) is the single source of truth. The service serves it at `/health` and on every log line, and the scorecard shows it in the sidebar.
