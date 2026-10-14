import { STATUS_KIND, type TStatusKind } from "@cpk/blueprint";
import { CHECK_OUTCOME, type TCheckFinding, type TEnvironmentReport, WAF_MODE } from "@cpk/contracts";
import { A, D, G } from "@mobily/ts-belt";
import { formatNumber } from "../../lib/format";
import { SAFEGUARD_DETAIL, SAFEGUARD_LABEL } from "../../messages/overview/message";

export type TSafeguard = { label: string; status: TStatusKind; detail: string };

const onOrInfo = (enabled: boolean): TStatusKind => (enabled ? STATUS_KIND.PASS : STATUS_KIND.INFO);

export const safeguards = (environment: TEnvironmentReport): ReadonlyArray<TSafeguard> => {
	const facts = environment.facts;
	const natPerZone = facts.natGateways >= A.length(facts.availabilityZones);
	const blocking = facts.wafMode === WAF_MODE.BLOCK;
	const rollback = facts.circuitBreakerRollback && facts.deploymentAlarms > 0;
	return [
		{
			label: SAFEGUARD_LABEL.MULTI_AZ,
			status: onOrInfo(facts.multiAz),
			detail: facts.multiAz ? SAFEGUARD_DETAIL.STANDBY : SAFEGUARD_DETAIL.SINGLE_ZONE,
		},
		{
			label: SAFEGUARD_LABEL.DATABASE_PROTECTION,
			status: onOrInfo(facts.databaseDeletionProtection),
			detail: facts.databaseDeletionProtection ? SAFEGUARD_DETAIL.PROTECTED : SAFEGUARD_DETAIL.SNAPSHOT,
		},
		{
			label: SAFEGUARD_LABEL.LOAD_BALANCER_PROTECTION,
			status: onOrInfo(facts.loadBalancerDeletionProtection),
			detail: facts.loadBalancerDeletionProtection ? SAFEGUARD_DETAIL.PROTECTED : SAFEGUARD_DETAIL.DISPOSABLE,
		},
		{
			label: SAFEGUARD_LABEL.NAT_PER_ZONE,
			status: onOrInfo(natPerZone),
			detail: `${facts.natGateways} ${SAFEGUARD_DETAIL.NAT_FOR} ${A.length(facts.availabilityZones)} ${SAFEGUARD_DETAIL.ZONES}`,
		},
		{
			label: SAFEGUARD_LABEL.WAF_BLOCKING,
			status: onOrInfo(blocking),
			detail: `${A.length(facts.wafRuleGroups)} ${SAFEGUARD_DETAIL.RULE_GROUPS}, ${facts.wafMode} ${SAFEGUARD_DETAIL.MODE}`,
		},
		{
			label: SAFEGUARD_LABEL.GUARDDUTY,
			status: onOrInfo(facts.guardDuty),
			detail: facts.guardDuty ? SAFEGUARD_DETAIL.ENABLED : SAFEGUARD_DETAIL.DISABLED_HERE,
		},
		{
			label: SAFEGUARD_LABEL.AUDIT_LOCK,
			status: STATUS_KIND.PASS,
			detail: `${facts.trailLockMode}, ${facts.trailRetentionDays} ${SAFEGUARD_DETAIL.DAYS}`,
		},
		{
			label: SAFEGUARD_LABEL.ROLLBACK,
			status: onOrInfo(rollback),
			detail: `${facts.deploymentAlarms} ${SAFEGUARD_DETAIL.DEPLOYMENT_ALARM}`,
		},
		{
			label: SAFEGUARD_LABEL.BACKUPS,
			status: onOrInfo(facts.backupRetentionDays > 0),
			detail: `${facts.backupRetentionDays} ${SAFEGUARD_DETAIL.DAYS}`,
		},
		{
			label: SAFEGUARD_LABEL.KEYS,
			status: onOrInfo(facts.customerManagedKeys > 0),
			detail: `${formatNumber(facts.customerManagedKeys)} ${SAFEGUARD_DETAIL.KEYS}`,
		},
	];
};

export type TAcknowledgedGroup = { ruleId: string; reason: string; resources: number };

export const acknowledgedGroups = (
	findings: ReadonlyArray<TCheckFinding>,
): ReadonlyArray<TAcknowledgedGroup> => {
	const acknowledged = A.filter(findings, (finding) => finding.outcome === CHECK_OUTCOME.ACKNOWLEDGED);
	const grouped = A.groupBy(acknowledged, (finding) => finding.ruleId);
	return A.sortBy(
		A.filterMap(D.toPairs(grouped), ([ruleId, group]) => {
			const first = A.head(group ?? []);
			return G.isNotNullable(first)
				? { ruleId, reason: first.reason ?? "", resources: A.length(group ?? []) }
				: undefined;
		}),
		(group) => group.ruleId,
	);
};
