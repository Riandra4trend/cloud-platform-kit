# SLO alarms

The kit alerts on how fast the error budget burns, using the multi-window, multi-burn-rate method from the Google SRE workbook. The library in `infra/src/slo/` turns an availability target into CloudWatch alarms; nothing about the thresholds is typed by hand.

## The indicator

Availability is measured at the Application Load Balancer as a CloudWatch metric math expression (`infra/src/slo/availability-sli.ts`):

```
IF((requests + rejected) > 0, (target 5xx + load balancer 5xx) / (requests + rejected), 0)
```

`rejected` is the load balancer's own 503 count, which covers requests that found no healthy target. Each metric is wrapped in `FILL(..., 0)`, so a quiet period counts as healthy rather than missing.

## The math

For a target `A` over a period of `P` days:

| Quantity | Formula |
|---|---|
| Error budget | `1 - A` |
| Error budget in minutes | `(1 - A) x P x 1440` |
| Burn rate of a policy | `budget consumed x P x 1440 / long window in minutes` |
| Error-ratio threshold | `burn rate x (1 - A)` |
| Time to fire at a total outage | `threshold x long window` |

The three default policies (`SRE_WORKBOOK_POLICIES` in `infra/src/slo/burn-rate.ts`) and what they produce for the production target of 99.9% over 30 days, which leaves an error budget of 43.2 minutes:

| Severity | Budget consumed | Long window | Short window | Burn rate | Threshold | Fires after, at a total outage |
|---|---|---|---|---|---|---|
| Page | 2% | 1 h | 5 min | 14.4 | 1.44% | 51.84 s |
| Page | 5% | 6 h | 30 min | 6 | 0.6% | 129.6 s |
| Ticket | 10% | 3 d | 6 h | 1 | 0.1% | 259.2 s |

Staging (99.5%) and dev (99%) use the same policies with their own targets, so their thresholds are five and ten times higher. The short window is one twelfth of the long one (`recommendedShortWindow`), which lets an alert reset soon after the errors stop.

## From plan to alarms

`createSloAlarms` (`infra/src/slo/slo-alarms.ts`) builds, for every policy, two CloudWatch alarms on the same expression: one whose period is the long window and one whose period is the short window, each with a single evaluation period and missing data treated as not breaching. A composite alarm per severity fires when both windows of any of its policies are in alarm:

```
page   = (1 h AND 5 min) OR (6 h AND 30 min)
ticket = (3 d AND 6 h)
```

Only the composites notify the KMS-encrypted SNS topic. The window alarms are named `cpk-<env>-slo-<severity>-<window>`, and the composites `cpk-<env>-slo-page` and `cpk-<env>-slo-ticket`.

`createDeploymentGuard` adds one more alarm with the fast-burn short window and threshold (5 minutes at 1.44% in production). The ECS service lists it as a deployment alarm with rollback, beside the circuit breaker, so a release that starts burning budget is rolled back by ECS without waiting for a person.

## Guard rails in the library

`planBurnRateAlert` validates a target and a policy before anything is built, and throws `ESloError` when:

- The target is not strictly between 0 and 1, or the period is not a whole number of days
- The budget share is not in `(0, 1]`, or the short window is not shorter than the long one
- The long window is longer than the SLO period
- A window is not a whole number of minutes, or a single period is longer than CloudWatch evaluates: one day for periods under an hour, seven days from an hour up
- The threshold would reach 100%, which no error ratio can exceed

## Using it for another service

```ts
const alarms = createSloAlarms(stack, {
	namePrefix: "cpk-prod-orders",
	target: { availability: 0.995, periodDays: 28 },
	errorRatio: loadBalancerErrorRatio(loadBalancer),
	actions: [new SnsAction(topic)],
});
```

Pass `policies` to replace the defaults; every policy goes through the same validation.

## How it is tested

- `infra/test/slo.test.ts` checks the workbook burn rates (14.4, 6 and 1), the thresholds for 99.9% and 99.5%, the 43.2-minute budget, a 28-day period, detection times, the one-twelfth short window, the validation errors and the CloudWatch limits
- `infra/test/slo-alarms.test.ts` synthesizes the alarms and checks each window's period and threshold, the metric math, the composites wired to the alert topic, the deployment guard and the synthesized thresholds in the report
- `infra/test/compute.test.ts` checks that the ECS service rolls back on the circuit breaker and on the deployment guard
- The scorecard's SLO view shows each planned threshold beside the thresholds found in the synthesized template
