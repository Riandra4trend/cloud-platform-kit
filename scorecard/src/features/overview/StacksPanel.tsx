import { STATUS_KIND } from "@cpk/blueprint";
import { RESOURCE_CATEGORY, type TEnvironmentReport } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";
import { CHIP_TONE, Chip } from "../../components/ui/Chip";
import { Panel } from "../../components/ui/Panel";
import { StatusGlyph } from "../../components/ui/StatusGlyph";
import { OVERVIEW_MESSAGE } from "../../messages/overview/message";

type TStacksPanelProps = { environment: TEnvironmentReport };

const HEADER_CELL =
	"px-3 py-2 text-left font-mono text-caption font-medium uppercase tracking-wide text-muted";

export const StacksPanel: FC<TStacksPanelProps> = (props): ReactElement => (
	<Panel id="stacks" title={OVERVIEW_MESSAGE.STACKS_TITLE}>
		<div className="-mx-5 overflow-x-auto">
			<table className="w-full min-w-[480px] text-small">
				<thead>
					<tr className="border-b border-grid">
						<th scope="col" className={`${HEADER_CELL} pl-5`}>
							{OVERVIEW_MESSAGE.STACK}
						</th>
						<th scope="col" className={HEADER_CELL}>
							{OVERVIEW_MESSAGE.CATEGORY}
						</th>
						<th scope="col" className={`${HEADER_CELL} text-right`}>
							{OVERVIEW_MESSAGE.RESOURCE_COUNT}
						</th>
						<th scope="col" className={`${HEADER_CELL} pr-5`}>
							{OVERVIEW_MESSAGE.TERMINATION}
						</th>
					</tr>
				</thead>
				<tbody>
					{A.map(props.environment.stacks, (stack) => (
						<tr key={stack.name} className="border-b border-grid last:border-b-0">
							<td className="whitespace-nowrap px-3 py-2.5 pl-5 font-mono text-slate">{stack.name}</td>
							<td className="px-3 py-2.5">
								<Chip
									tone={stack.category === RESOURCE_CATEGORY.COMPUTE ? CHIP_TONE.COMPUTE : CHIP_TONE.NEUTRAL}
								>
									{stack.category}
								</Chip>
							</td>
							<td className="tabular px-3 py-2.5 text-right text-slate">{stack.resourceCount}</td>
							<td className="px-3 py-2.5 pr-5">
								<span className="inline-flex items-center gap-1.5 text-slate">
									<StatusGlyph
										kind={stack.terminationProtection ? STATUS_KIND.PASS : STATUS_KIND.INFO}
										size={14}
									/>
									{stack.terminationProtection ? OVERVIEW_MESSAGE.ON : OVERVIEW_MESSAGE.OFF}
								</span>
							</td>
						</tr>
					))}
				</tbody>
			</table>
		</div>
	</Panel>
);
