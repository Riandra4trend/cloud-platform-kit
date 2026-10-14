import type { TEnvironmentReport } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";
import { PageHeader } from "../../components/ui/PageHeader";
import { Panel } from "../../components/ui/Panel";
import { Tile } from "../../components/ui/Tile";
import { formatMinutes, formatPercent, formatTarget } from "../../lib/format";
import { SLO_MESSAGE } from "../../messages/slo/message";
import { BurnRateTable } from "./BurnRateTable";
import { severityLabel } from "./slo-model";
import { WindowChart } from "./WindowChart";

type TSloViewProps = { environment: TEnvironmentReport };

const SECONDS_PER_MINUTE = 60;

export const SloView: FC<TSloViewProps> = (props): ReactElement => {
	const slo = props.environment.slo;
	return (
		<>
			<PageHeader title={`${SLO_MESSAGE.TITLE}: ${props.environment.label}`} lead={SLO_MESSAGE.LEAD} />
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
				<Tile
					eyebrow={SLO_MESSAGE.TARGET}
					value={formatTarget(slo.availabilityTarget)}
					detail={`${SLO_MESSAGE.PERIOD}: ${slo.periodDays} ${SLO_MESSAGE.DAYS}`}
				/>
				<Tile
					eyebrow={SLO_MESSAGE.BUDGET}
					value={formatMinutes(slo.errorBudgetMinutes)}
					detail={`${formatPercent(1 - slo.availabilityTarget)} / ${slo.periodDays} ${SLO_MESSAGE.DAYS}`}
				/>
				<Tile
					eyebrow={SLO_MESSAGE.COMPOSITES}
					value={String(A.length(slo.compositeAlarms))}
					detail={`${A.length(slo.alarms) * 2} ${SLO_MESSAGE.ALARMS.toLowerCase()}`}
				/>
				<Tile
					eyebrow={SLO_MESSAGE.GUARD}
					value={formatPercent(slo.deploymentGuard.threshold)}
					detail={
						<span className="font-mono text-caption">
							{slo.deploymentGuard.alarm}, {slo.deploymentGuard.periodSeconds / SECONDS_PER_MINUTE} min{" "}
							{SLO_MESSAGE.PERIOD_LABEL}
						</span>
					}
				/>
			</div>
			<Panel id="sli" title={SLO_MESSAGE.SLI} lead={SLO_MESSAGE.SLI_DETAIL}>
				<BurnRateTable alarms={slo.alarms} />
			</Panel>
			<div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
				<Panel id="windows" title={SLO_MESSAGE.WINDOWS_CHART}>
					<WindowChart alarms={slo.alarms} />
				</Panel>
				<Panel id="composites" title={SLO_MESSAGE.COMPOSITES} lead={SLO_MESSAGE.COMPOSITE_LEAD}>
					<ul className="flex flex-col gap-4">
						{A.map(slo.compositeAlarms, (composite) => (
							<li key={composite.name}>
								<p className="flex items-baseline gap-2">
									<span className="font-mono text-small font-semibold text-slate">{composite.name}</span>
									<span className="text-caption text-muted">{severityLabel(composite.severity)}</span>
								</p>
								<p className="mt-1 break-words rounded-sharp bg-wash px-3 py-2 font-mono text-caption leading-relaxed text-slate">
									{composite.rule}
								</p>
							</li>
						))}
					</ul>
					<p className="mt-4 border-t border-grid pt-3 text-small text-slate">
						<span className="font-semibold">{SLO_MESSAGE.GUARD}. </span>
						{SLO_MESSAGE.GUARD_LEAD}
					</p>
				</Panel>
			</div>
		</>
	);
};
