import { STATUS_KIND } from "@cpk/blueprint";
import { DATA_CLASSIFICATION, type TEnvironmentReport } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";
import { OutcomeCounts } from "../../components/ui/OutcomeCounts";
import { Tile } from "../../components/ui/Tile";
import { formatMinutes, formatNumber, formatTarget } from "../../lib/format";
import { OVERVIEW_MESSAGE } from "../../messages/overview/message";

type TOverviewTilesProps = { environment: TEnvironmentReport };

export const OverviewTiles: FC<TOverviewTilesProps> = (props): ReactElement => {
	const totals = props.environment.policy.totals;
	const residency = props.environment.residency;
	const approvedStacks = A.length(A.filter(residency.stacks, (stack) => stack.approved));
	const publicOrigins = A.length(
		A.filter(residency.edgeOrigins, (origin) => origin.classification === DATA_CLASSIFICATION.PUBLIC),
	);
	const failing = totals.fail + totals.warning;
	const slo = props.environment.slo;
	return (
		<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
			<Tile
				eyebrow={OVERVIEW_MESSAGE.CHECKS}
				value={formatNumber(totals.pass + totals.acknowledged + failing)}
				status={failing === 0 ? STATUS_KIND.PASS : STATUS_KIND.FAIL}
				detail={<OutcomeCounts counts={totals} compact />}
			/>
			<Tile
				eyebrow={OVERVIEW_MESSAGE.RESIDENCY}
				value={`${approvedStacks}/${A.length(residency.stacks)}`}
				status={approvedStacks === A.length(residency.stacks) ? STATUS_KIND.PASS : STATUS_KIND.FAIL}
				detail={
					<span>
						{OVERVIEW_MESSAGE.RESIDENCY_STACKS}
						<span className="block text-muted">
							{publicOrigins}/{A.length(residency.edgeOrigins)} {OVERVIEW_MESSAGE.RESIDENCY_EDGE}
						</span>
					</span>
				}
			/>
			<Tile
				eyebrow={OVERVIEW_MESSAGE.RESOURCES}
				value={formatNumber(A.length(props.environment.resources))}
				detail={`${OVERVIEW_MESSAGE.RESOURCES_DETAIL} ${A.length(props.environment.stacks)} ${OVERVIEW_MESSAGE.STACKS}`}
			/>
			<Tile
				eyebrow={OVERVIEW_MESSAGE.SLO}
				value={formatTarget(slo.availabilityTarget)}
				detail={`${formatMinutes(slo.errorBudgetMinutes)} ${OVERVIEW_MESSAGE.SLO_BUDGET} ${slo.periodDays} ${OVERVIEW_MESSAGE.DAYS}`}
			/>
		</div>
	);
};
