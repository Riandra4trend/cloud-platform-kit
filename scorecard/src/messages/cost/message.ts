export const COST_MESSAGE = {
	TITLE: "Cost model",
	LEAD: "Monthly usage computed from the synthesized templates. Prices come only from infra/pricing/prices.json, which the owner fills in, so nothing here is an estimate until that file is complete.",
	MISSING_TITLE: "Prices are not filled in yet",
	MISSING_BODY:
		"Add the currency, the source and the date you captured the prices, then a unit price for each line, to infra/pricing/prices.json and run npm run synth.",
	INCOMPLETE_TITLE: "Some prices are missing",
	INCOMPLETE_BODY: "The total stays empty until the price file covers every line.",
	ITEM: "Line item",
	UNIT: "Unit",
	QUANTITY: "Monthly quantity",
	UNIT_PRICE: "Unit price",
	MONTHLY: "Monthly cost",
	NOT_SET: "-",
	TOTAL: "Monthly total",
	HOURS: "hours per month",
	SOURCE: "Quantities from",
	ASSUMPTIONS: "Not included",
	ASSUMPTIONS_BODY:
		"Traffic-driven charges (data transfer, NAT processing, log ingestion, requests, GuardDuty usage) depend on the client's load and are listed as owner assumptions in docs/cost-model.md.",
} as const;

export const COST_ITEM_LABEL: Readonly<Record<string, string>> = {
	"nat-gateway-hour": "NAT gateway hours",
	"interface-endpoint-hour": "Interface endpoint hours (per zone)",
	"fargate-vcpu-hour": "Fargate vCPU hours",
	"fargate-gb-hour": "Fargate memory GB hours",
	"rds-instance-hour": "Database instance hours",
	"rds-storage-gb-month": "Database storage GB-months",
	"alb-hour": "Load balancer hours",
	"kms-key-month": "KMS keys",
	"secret-month": "Secrets",
	"alarm-month": "CloudWatch alarms",
	"composite-alarm-month": "Composite alarms",
	"waf-web-acl-month": "WAF web ACLs",
	"waf-rule-month": "WAF rules",
};
