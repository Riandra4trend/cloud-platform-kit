# Cost model

The kit computes how much of each billable thing an environment uses; it never contains a price. Prices are an owner decision that changes with the region, the date, discounts and the currency of the contract, so they live in one file the owner fills in: `infra/pricing/prices.json`. Until that file is complete, the scorecard shows quantities and says that the estimate is not available.

## Method

1. `npm run synth` reads the synthesized templates of each environment and derives monthly usage (`infra/src/report/cost-usage.ts`)
2. Each line is priced as `monthly quantity x unit price`, with the unit price taken from the price file by its key
3. The monthly total appears only when the price file has a currency and a price for every line of that environment; a partly filled file shows the priced lines and no total

A month is 730 hours. Quantities assume the service runs its desired task count all month, which is the floor of what autoscaling will do, not a forecast of traffic.

## Line items

| Key | Unit | Quantity per month |
|---|---|---|
| `nat-gateway-hour` | hour | NAT gateways x 730 |
| `interface-endpoint-hour` | hour | Interface endpoints x zones per endpoint x 730 |
| `fargate-vcpu-hour` | hour | Desired tasks x task vCPU x 730 |
| `fargate-gb-hour` | hour | Desired tasks x task memory in GiB x 730 |
| `rds-instance-hour:<class>` | hour | 730, doubled for a Multi-AZ instance |
| `rds-storage-gb-month` | GB-month | Allocated storage, doubled for Multi-AZ |
| `alb-hour` | hour | 730 |
| `kms-key-month` | month | Customer-managed keys |
| `secret-month` | month | Secrets |
| `alarm-month` | month | Standard alarms |
| `composite-alarm-month` | month | Composite alarms |
| `waf-web-acl-month` | month | Web ACLs |
| `waf-rule-month` | month | Rules in the web ACL |

With the shipped profiles, the synthesized quantities are:

| Key | dev | staging | prod |
|---|---|---|---|
| `nat-gateway-hour` | 730 | 730 | 2,190 |
| `interface-endpoint-hour` | 4,380 | 8,760 | 13,140 |
| `fargate-vcpu-hour` | 182.5 | 730 | 2,190 |
| `fargate-gb-hour` | 365 | 1,460 | 4,380 |
| `rds-instance-hour` | 730 (`db.t4g.micro`) | 730 (`db.t4g.small`) | 1,460 (`db.m6g.large`) |
| `rds-storage-gb-month` | 20 | 20 | 200 |
| `alb-hour` | 730 | 730 | 730 |
| `kms-key-month` | 3 | 3 | 3 |
| `secret-month` | 1 | 1 | 1 |
| `alarm-month` | 12 | 12 | 12 |
| `composite-alarm-month` | 2 | 2 | 2 |
| `waf-web-acl-month` | 1 | 1 | 1 |
| `waf-rule-month` | 5 | 5 | 5 |

## Not modeled

These depend on traffic or data volume that the templates cannot know. Add them to your own estimate:

- Data processing: NAT gateway and interface endpoint gigabytes, load balancer capacity units, CloudFront requests and transfer, and data transfer out of AWS
- AWS WAF requests, KMS API requests and Secrets Manager API calls
- CloudWatch Logs ingestion and storage, metrics from Container Insights and the collector, X-Ray traces, and dashboard charges beyond the free allowance
- Backup storage beyond the free automated-backup allowance, Performance Insights retention, and RDS I/O and throughput above the gp3 baseline
- With the recovery profile: backup storage in both vaults and the cross-region transfer of each daily copy
- GuardDuty, which is billed on the events and runtime it analyzes
- Support plans, taxes and any discount or commitment

## Filling the price file

```json
{
	"currency": "USD",
	"source": "AWS price list for Asia Pacific (Jakarta), on-demand",
	"capturedOn": "YYYY-MM-DD",
	"prices": {
		"nat-gateway-hour": null,
		"rds-instance-hour:db.m6g.large": null
	}
}
```

- `currency` is `USD` or `IDR`; IDR amounts are shown without decimals
- `source` says where the prices came from, and `capturedOn` when, so a reader can judge how fresh the estimate is
- Every key listed under `prices` takes a non-negative number or `null`; keys are checked against the Zod schema in `infra/src/report/price-file.ts`, and a malformed file stops `npm run synth`
- Run `npm run synth` again and open the cost view of the scorecard

`infra/test/report.test.ts` checks that quantities come from the templates and that nothing is priced without the owner's file.
