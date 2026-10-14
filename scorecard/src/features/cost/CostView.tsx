import { PRICE_FILE_STATUS, type TEnvironmentReport } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";
import { match } from "ts-pattern";
import { PageHeader } from "../../components/ui/PageHeader";
import { Panel } from "../../components/ui/Panel";
import { EmptyState } from "../../components/ui/States";
import { formatMoney, formatNumber } from "../../lib/format";
import { COST_ITEM_LABEL, COST_MESSAGE } from "../../messages/cost/message";

type TCostViewProps = { environment: TEnvironmentReport };

const HEADER_CELL =
	"px-3 py-2 text-left font-mono text-caption font-medium uppercase tracking-wide text-muted";
const ITEM_SEPARATOR = ":";

const itemLabel = (item: string): string => {
	const [key = item, variant] = item.split(ITEM_SEPARATOR);
	const label = COST_ITEM_LABEL[key] ?? key;
	return variant === undefined ? label : `${label} (${variant})`;
};

export const CostView: FC<TCostViewProps> = (props): ReactElement => {
	const cost = props.environment.cost;
	const money = (value: number | null): string =>
		value === null || cost.currency === null ? COST_MESSAGE.NOT_SET : formatMoney(value, cost.currency);
	const notice = match(cost.priceFileStatus)
		.with(PRICE_FILE_STATUS.MISSING, () => (
			<EmptyState title={COST_MESSAGE.MISSING_TITLE} body={COST_MESSAGE.MISSING_BODY} />
		))
		.with(PRICE_FILE_STATUS.INCOMPLETE, () => (
			<EmptyState title={COST_MESSAGE.INCOMPLETE_TITLE} body={COST_MESSAGE.INCOMPLETE_BODY} />
		))
		.with(PRICE_FILE_STATUS.COMPLETE, () => null)
		.exhaustive();
	return (
		<>
			<PageHeader title={`${COST_MESSAGE.TITLE}: ${props.environment.label}`} lead={COST_MESSAGE.LEAD} />
			{notice}
			<Panel
				id="usage"
				title={COST_MESSAGE.QUANTITY}
				lead={`${formatNumber(cost.hoursPerMonth)} ${COST_MESSAGE.HOURS}`}
			>
				<div className="-mx-5 overflow-x-auto">
					<table className="w-full min-w-[640px] text-small">
						<thead>
							<tr className="border-b border-grid">
								<th scope="col" className={`${HEADER_CELL} pl-5`}>
									{COST_MESSAGE.ITEM}
								</th>
								<th scope="col" className={HEADER_CELL}>
									{COST_MESSAGE.UNIT}
								</th>
								<th scope="col" className={`${HEADER_CELL} text-right`}>
									{COST_MESSAGE.QUANTITY}
								</th>
								<th scope="col" className={`${HEADER_CELL} text-right`}>
									{COST_MESSAGE.UNIT_PRICE}
								</th>
								<th scope="col" className={`${HEADER_CELL} pr-5 text-right`}>
									{COST_MESSAGE.MONTHLY}
								</th>
							</tr>
						</thead>
						<tbody className="tabular">
							{A.map(cost.lines, (line) => (
								<tr key={line.item} className="border-b border-grid">
									<td className="px-3 py-2.5 pl-5 text-slate">{itemLabel(line.item)}</td>
									<td className="px-3 py-2.5 font-mono text-caption text-muted">{line.unit}</td>
									<td className="px-3 py-2.5 text-right text-slate">{formatNumber(line.monthlyQuantity)}</td>
									<td className="px-3 py-2.5 text-right text-muted">{money(line.unitPrice)}</td>
									<td className="px-3 py-2.5 pr-5 text-right text-slate">{money(line.monthlyCost)}</td>
								</tr>
							))}
							<tr>
								<th scope="row" colSpan={4} className="px-3 py-3 pl-5 text-left font-semibold text-slate">
									{COST_MESSAGE.TOTAL}
								</th>
								<td className="px-3 py-3 pr-5 text-right font-semibold text-slate">
									{money(cost.monthlyTotal)}
								</td>
							</tr>
						</tbody>
					</table>
				</div>
			</Panel>
			<p className="text-small text-muted">
				<span className="font-semibold text-slate">{COST_MESSAGE.ASSUMPTIONS}. </span>
				{COST_MESSAGE.ASSUMPTIONS_BODY}
			</p>
		</>
	);
};
