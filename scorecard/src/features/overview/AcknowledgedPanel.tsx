import { STATUS_KIND } from "@cpk/blueprint";
import type { TEnvironmentReport } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";
import { Panel } from "../../components/ui/Panel";
import { StatusGlyph } from "../../components/ui/StatusGlyph";
import { formatMultiplier } from "../../lib/format";
import { OVERVIEW_MESSAGE } from "../../messages/overview/message";
import { acknowledgedGroups } from "./overview-model";

type TAcknowledgedPanelProps = {
	environment: TEnvironmentReport;
	onSeeAll: () => void;
	limit: number;
};

export const AcknowledgedPanel: FC<TAcknowledgedPanelProps> = (props): ReactElement => (
	<Panel
		id="acknowledged"
		title={OVERVIEW_MESSAGE.ACKNOWLEDGED_TITLE}
		lead={OVERVIEW_MESSAGE.ACKNOWLEDGED_LEAD}
		actions={
			<button
				type="button"
				onClick={props.onSeeAll}
				className="rounded-sharp border border-grid px-3 py-1.5 text-small font-medium text-slate hover:bg-wash"
			>
				{OVERVIEW_MESSAGE.SEE_ALL}
			</button>
		}
	>
		<ul className="grid grid-cols-1 gap-x-8 gap-y-3 md:grid-cols-2">
			{A.map(A.take(acknowledgedGroups(props.environment.policy.findings), props.limit), (group) => (
				<li key={group.ruleId} className="flex items-start gap-2.5">
					<span className="mt-0.5">
						<StatusGlyph kind={STATUS_KIND.WARN} size={16} />
					</span>
					<span className="min-w-0">
						<span className="flex flex-wrap items-baseline gap-x-2">
							<span className="font-mono text-small font-medium text-slate">{group.ruleId}</span>
							<span className="tabular text-caption text-muted">{formatMultiplier(group.resources)}</span>
						</span>
						<span className="mt-0.5 block text-caption leading-relaxed text-slate">{group.reason}</span>
					</span>
				</li>
			))}
		</ul>
	</Panel>
);
