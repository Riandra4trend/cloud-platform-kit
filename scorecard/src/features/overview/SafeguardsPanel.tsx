import type { TEnvironmentReport } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";
import { Panel } from "../../components/ui/Panel";
import { StatusGlyph } from "../../components/ui/StatusGlyph";
import { OVERVIEW_MESSAGE } from "../../messages/overview/message";
import { safeguards } from "./overview-model";

type TSafeguardsPanelProps = { environment: TEnvironmentReport };

export const SafeguardsPanel: FC<TSafeguardsPanelProps> = (props): ReactElement => (
	<Panel id="safeguards" title={OVERVIEW_MESSAGE.SAFEGUARDS_TITLE} lead={OVERVIEW_MESSAGE.SAFEGUARDS_LEAD}>
		<ul className="flex flex-col divide-y divide-grid">
			{A.map(safeguards(props.environment), (safeguard) => (
				<li key={safeguard.label} className="flex items-start gap-2.5 py-2 first:pt-0 last:pb-0">
					<span className="mt-0.5">
						<StatusGlyph kind={safeguard.status} size={16} />
					</span>
					<span className="min-w-0">
						<span className="block text-small font-medium text-slate">{safeguard.label}</span>
						<span className="block text-caption text-muted">{safeguard.detail}</span>
					</span>
				</li>
			))}
		</ul>
	</Panel>
);
