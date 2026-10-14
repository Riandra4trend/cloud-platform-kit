# Cloud Platform Kit

An AWS CDK v2 kit in TypeScript for a containerized service in Asia Pacific (Jakarta): six stacks per environment, a data residency guard, cdk-nag plus the kit's own policy pack, burn-rate SLO alarms, keyless GitHub Actions delivery, a reference Hono service and a static scorecard. npm workspaces: `blueprint`, `contracts`, `infra`, `service`, `ci` and `scorecard`.

## Read this before you write

| Before | Read |
|---|---|
| Any `.ts` or `.tsx` file, including a one-line change | "TypeScript conventions" below, the full ruleset |
| A stack, construct, policy rule or acknowledgment | `docs/architecture.md`, then "Rules that fail synthesis" below |
| The SLO library or an alarm | `docs/slo.md` |
| The scorecard or the diagram | `docs/design-system.md` |
| Running, deploying or operating | `README.md`, then `docs/runbooks/` |
| A claim about what works | `docs/status.md`, which must stay true |

## Layout

| Path | Holds |
|---|---|
| `infra/bin/` | `app.ts` for the CDK CLI and `synth.ts` for the offline pipeline that also writes the report and the diagrams |
| `infra/src/config/` | The Zod profile schema, the production rules and the dev, staging, prod and recovery profiles |
| `infra/src/stacks/` | One folder per stack, one responsibility per file |
| `infra/src/policy/` | The residency guard, the CPK rules, the audited AwsSolutions pack, acknowledgments and the check ledger |
| `infra/src/slo/` | Burn-rate math, CloudWatch limits, the availability SLI and the alarm builders |
| `infra/src/report/`, `infra/src/diagram/` | The platform report built from the cloud assembly and the SVG drawn from it |
| `infra/src/messages/` | Every sentence the infrastructure emits: descriptions, acknowledgment reasons, rule texts and diagram labels |
| `service/src/` | The reference service, organized by feature (`health`, `consents`, `http`, `telemetry`) |
| `scorecard/src/` | `features/` per view, shared `components/`, `hooks/`, `lib/` and `messages/` |
| `contracts/src/` | The version, the report schema and the logger |
| `blueprint/src/` | Design tokens, glyphs and contrast math |
| `ci/src/` | The workflow policy checker |
| `scripts/` | Repository checks that Biome cannot express |

## Rules that fail synthesis

- The residency guard (`infra/src/policy/residency/`) reports through `Validations.of(node).addError`, which cannot be acknowledged. A region is approved only in a profile's `approvedRegions`, and a region outside Indonesia needs the reference of a recorded transfer decision
- A cdk-nag or CPK finding is silenced only by `acknowledge(scope, ACKNOWLEDGMENT.X)`, with the reason written in `infra/src/messages/policy/acknowledgments.ts`. Acknowledge the narrowest construct, never a stack or the app
- An acknowledgment that no longer matches a finding is stale and fails `npm run synth`; delete it in the same change that removed the finding
- No context lookups: availability zones come from the profile, so synthesis needs no AWS credentials. A construct that calls `fromLookup` or reads `stack.availabilityZones` without context breaks this and the synthesis test catches it
- Production safety lives in the profile schema (`infra/src/config/refinements.ts`) and again in the CPK rules, so a weakened profile fails twice

## TypeScript conventions

- Components are `export const Name: FC<TProps> = (props): ReactElement =>`, props are read as `props.x` and never destructured in the parameter list
- Arrow functions only; the `function` keyword is not used
- No plain strings: user-facing copy lives in a `messages/<feature>/message.ts` file as a `SCREAMING_SNAKE` `as const` object, and domain keys live in a const object with the union type derived from it. Tailwind classes, CDK construct IDs and test fixtures are exempt
- Prefixes: `T` for type aliases, `I` only for a literal `interface`, `E` for enums and error classes
- `ts-pattern` for anything with more than one meaningful case; a plain ternary for one true or false branch; a guard `if` that returns or throws is fine
- `@mobily/ts-belt` (`A`, `D`, `G`) instead of native array and object helpers where an equivalent exists
- Every named function declares its return type
- 200 lines at most per file, split by responsibility
- Components render; data, derived state and effects live in hooks or model files beside them
- No comments that explain what code does; rename or restructure instead, and put external constraints in the docs
- Biome formats and lints everything (`npm run lint:fix`)

## Writing rules

- No em dash and no en dash anywhere: not in code, copy, Markdown, commit messages or pull requests. Rewrite with a comma, a colon, a semicolon, parentheses or a new sentence, and do not substitute a lookalike glyph. `npm run rules` checks every tracked file
- A list item carries no closing full stop, even when it is a full sentence; a question mark or an exclamation mark stays
- Synthetic data only: example accounts are `111111111111`, `222222222222` and `333333333333`, domains are `example.com` and `example-org`
- Content must be true: no invented client, metric, price or result. A number in the docs is either read from the code or measured, with its conditions stated
- Logs are JSON lines from `@cpk/contracts/logging`, never `console.log`; every line carries the version, and the logger redacts secrets and personal data

## Every change bumps the version

Bump `version` in the root `package.json` in the same commit: patch for a fix, chore or docs change, minor for a feature or a behavior change, major for a breaking change. `contracts/src/version.ts` reads it as `APP_VERSION`, the service serves it at `/health` and on every log line, and the scorecard shows it.

## Commands

Every command is an npm script, and the `Makefile` maps each target to the script of the same purpose (`make check` is `npm run check`). Tests run with at most two workers. Run `npm run ci` before pushing, then `npx cdk synth --quiet` to confirm the CLI path.

## Commits and pull requests

Branch off `main`, keep the branch short-lived and squash-merge once CI is green. Commits and pull requests carry no AI attribution: no `Co-Authored-By` trailer for a tool, no session line and no "Generated with" footer. Commits are authored by the account that owns the work.

## Where these rules live

This file is the single source of truth for agent instructions and is vendor-neutral. `CLAUDE.md` is a one-line stub that imports it (`@AGENTS.md`). Edit this file, never the stub.
