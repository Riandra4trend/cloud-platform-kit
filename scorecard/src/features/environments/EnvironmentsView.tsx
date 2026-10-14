import { STATUS_KIND } from "@cpk/blueprint";
import type { TPlatformReport } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";
import { PageHeader } from "../../components/ui/PageHeader";
import { Panel } from "../../components/ui/Panel";
import { StatusGlyph } from "../../components/ui/StatusGlyph";
import { ENVIRONMENTS_MESSAGE } from "../../messages/environments/message";
import { comparisonRows, isFlag, type TCellValue } from "./environment-rows";

type TEnvironmentsViewProps = { report: TPlatformReport };

const HEADER_CELL =
	"px-3 py-2.5 text-left font-mono text-caption font-medium uppercase tracking-wide text-muted";

type TCellProps = { value: TCellValue };

const Cell: FC<TCellProps> = (props): ReactElement =>
	isFlag(props.value) ? (
		<span className="inline-flex items-center gap-1.5">
			<StatusGlyph kind={props.value ? STATUS_KIND.PASS : STATUS_KIND.INFO} size={15} />
			{props.value ? ENVIRONMENTS_MESSAGE.YES : ENVIRONMENTS_MESSAGE.NO}
		</span>
	) : (
		<span className="font-mono">{String(props.value)}</span>
	);

export const EnvironmentsView: FC<TEnvironmentsViewProps> = (props): ReactElement => {
	const rows = comparisonRows(props.report.environments);
	return (
		<>
			<PageHeader title={ENVIRONMENTS_MESSAGE.TITLE} lead={ENVIRONMENTS_MESSAGE.LEAD} />
			<Panel id="comparison" title={ENVIRONMENTS_MESSAGE.PANEL_TITLE}>
				<div className="-mx-5 overflow-x-auto">
					<table className="w-full min-w-[640px] text-small">
						<thead>
							<tr className="border-b border-grid">
								<th scope="col" className={`${HEADER_CELL} pl-5`}>
									{ENVIRONMENTS_MESSAGE.SETTING}
								</th>
								{A.map(props.report.environments, (environment) => (
									<th key={environment.name} scope="col" className={HEADER_CELL}>
										{environment.label}
									</th>
								))}
							</tr>
						</thead>
						<tbody className="tabular">
							{A.map(rows, (row) => (
								<tr
									key={row.label}
									className={`border-b border-grid last:border-b-0 ${row.differs ? "bg-wash" : ""}`}
								>
									<th scope="row" className="px-3 py-2.5 pl-5 text-left font-medium text-slate">
										<span className="flex flex-wrap items-center gap-x-2 gap-y-1">
											{row.label}
											{row.differs ? (
												<span
													className="whitespace-nowrap rounded-sharp border border-grid bg-panel px-1.5 font-mono text-caption font-normal text-muted"
													title={ENVIRONMENTS_MESSAGE.DIFFERS}
												>
													{ENVIRONMENTS_MESSAGE.DIFFERS_SHORT}
												</span>
											) : null}
										</span>
									</th>
									{A.mapWithIndex(row.values, (index, value) => (
										<td key={index} className="px-3 py-2.5 text-slate">
											<Cell value={value} />
										</td>
									))}
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</Panel>
		</>
	);
};
