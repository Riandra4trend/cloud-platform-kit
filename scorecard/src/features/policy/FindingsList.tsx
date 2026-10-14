import { STATUS_KIND } from "@cpk/blueprint";
import type { TCheckFinding } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";
import { StatusGlyph } from "../../components/ui/StatusGlyph";
import { shortPath } from "../../lib/format";

type TFindingsListProps = { findings: ReadonlyArray<TCheckFinding> };

export const FindingsList: FC<TFindingsListProps> = (props): ReactElement => (
	<ul className="flex flex-col divide-y divide-grid">
		{A.mapWithIndex(props.findings, (index, finding) => (
			<li
				key={`${finding.ruleId}-${finding.resourcePath}-${index}`}
				className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0"
			>
				<div className="flex items-start gap-2">
					<span className="mt-0.5">
						<StatusGlyph kind={STATUS_KIND.WARN} size={16} />
					</span>
					<span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
						<span className="break-all font-mono text-small font-medium text-slate">{finding.ruleId}</span>
						<span className="truncate font-mono text-caption text-muted" title={finding.resourcePath}>
							{shortPath(finding.resourcePath, 2)}
						</span>
					</span>
				</div>
				<p className="pl-6 text-small leading-relaxed text-slate">{finding.reason}</p>
			</li>
		))}
	</ul>
);
