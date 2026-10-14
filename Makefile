# Every target delegates to the npm script of the same purpose, so on a machine without make
# the npm script is the equivalent: `make check` is `npm run check`.

.DEFAULT_GOAL := help
.PHONY: help setup lint lint-fix format rules typecheck test test-watch check synth cdk-synth ci-check \
	dev-service build-service start-service dev-scorecard build-scorecard preview-scorecard build e2e \
	screenshots compose-config ci

help: ## List every target
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "} {printf "  %-18s %s\n", $$1, $$2}'

setup: ## Install every workspace's dependencies
	npm run setup

lint: ## Biome, the repository writing rules and the workflow policy checker
	npm run lint

lint-fix: ## Apply Biome's safe fixes and formatting
	npm run lint:fix

format: ## Format every file with Biome
	npm run format

rules: ## Check for dashes, list items ending in a full stop and the CLAUDE.md stub
	npm run rules

typecheck: ## Type-check the Node packages and the scorecard
	npm run typecheck

test: ## Run every test once with at most two workers
	npm test

test-watch: ## Re-run tests on change
	npm run test:watch

check: ## Lint, typecheck and test
	npm run check

synth: ## Synthesize every environment offline and write the report and diagrams
	npm run synth

cdk-synth: ## Synthesize through the CDK CLI (no AWS credentials needed)
	npm run cdk:synth

ci-check: ## Check the GitHub Actions workflows against the delivery policy
	npm run ci:check

dev-service: ## Run the reference service with reload
	npm run dev:service

build-service: ## Bundle the reference service into service/dist
	npm run build:service

start-service: ## Start the bundled reference service
	npm run start:service

dev-scorecard: ## Serve the scorecard with hot reload
	npm run dev:scorecard

build-scorecard: ## Build the static scorecard into scorecard/dist
	npm run build:scorecard

preview-scorecard: ## Serve the built scorecard on port 4174
	npm run preview:scorecard

build: ## Synthesize, bundle the service and build the scorecard
	npm run build

e2e: ## Browser smoke tests against the built scorecard
	npm run e2e

screenshots: ## Capture the documentation screenshots at 1440x900
	npm run screenshots

compose-config: ## Validate the local observability stack without starting it
	npm run compose:config

ci: ## Everything CI runs before the CDK CLI synth
	npm run ci
