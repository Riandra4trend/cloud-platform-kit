import { STATUS_KIND } from "@cpk/blueprint";
import type { TSloAlarm } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";
import { StatusGlyph } from "../../components/ui/StatusGlyph";
import { formatDuration, formatMultiplier, formatPercent, formatWindow } from "../../lib/format";
import { SLO_MESSAGE } from "../../messages/slo/message";
import { severityLabel, thresholdsMatch } from "./slo-model";

type TBurnRateTableProps = { alarms: ReadonlyArray<TSloAlarm> };

const HEADER_CELL =
	"px-3 py-2 text-left font-mono text-caption font-medium uppercase tracking-wide text-muted";
const CELL = "px-3 py-2.5 align-top";

export const BurnRateTable: FC<TBurnRateTableProps> = (props): ReactElement => (
	<div className="-mx-5 overflow-x-auto">
		<table className="w-full min-w-[880px] text-small">
			<thead>
				<tr className="border-b border-grid">
					<th scope="col" className={`${HEADER_CELL} pl-5`}>
						{SLO_MESSAGE.SEVERITY}
					</th>
					<th scope="col" className={HEADER_CELL}>
						{SLO_MESSAGE.WINDOWS}
					</th>
					<th scope="col" className={`${HEADER_CELL} text-right`}>
						{SLO_MESSAGE.BURN_RATE}
					</th>
					<th scope="col" className={`${HEADER_CELL} text-right`}>
						{SLO_MESSAGE.THRESHOLD}
					</th>
					<th scope="col" className={`${HEADER_CELL} text-right`}>
						{SLO_MESSAGE.BUDGET_SPENT}
					</th>
					<th scope="col" className={`${HEADER_CELL} text-right`}>
						{SLO_MESSAGE.DETECTION}
					</th>
					<th scope="col" className={`${HEADER_CELL} pr-5`}>
						{SLO_MESSAGE.ALARMS}
					</th>
				</tr>
			</thead>
			<tbody className="tabular">
				{A.map(props.alarms, (alarm) => (
					<tr key={alarm.longAlarm} className="border-b border-grid last:border-b-0">
						<td className={`${CELL} pl-5 font-semibold text-slate`}>{severityLabel(alarm.severity)}</td>
						<td className={`${CELL} whitespace-nowrap font-mono text-slate`}>
							{formatWindow(alarm.longWindowMinutes)} + {formatWindow(alarm.shortWindowMinutes)}
						</td>
						<td className={`${CELL} text-right font-mono text-slate`}>{formatMultiplier(alarm.burnRate)}</td>
						<td className={`${CELL} text-right font-mono text-slate`}>
							{formatPercent(alarm.errorRateThreshold)}
						</td>
						<td className={`${CELL} text-right text-slate`}>{alarm.budgetConsumedPercent}%</td>
						<td className={`${CELL} text-right text-slate`}>
							{formatDuration(alarm.detectionSecondsAtFullOutage)}
						</td>
						<td className={`${CELL} pr-5`}>
							<span className="block font-mono text-caption text-slate">{alarm.longAlarm}</span>
							<span className="block font-mono text-caption text-slate">{alarm.shortAlarm}</span>
							<span className="mt-1 flex items-center gap-1 whitespace-nowrap text-caption text-muted">
								<StatusGlyph kind={thresholdsMatch(alarm) ? STATUS_KIND.PASS : STATUS_KIND.FAIL} size={13} />
								{SLO_MESSAGE.SYNTHESIZED}:{" "}
								{thresholdsMatch(alarm) ? SLO_MESSAGE.MATCHES : SLO_MESSAGE.DIFFERS}
							</span>
						</td>
					</tr>
				))}
			</tbody>
		</table>
	</div>
);
