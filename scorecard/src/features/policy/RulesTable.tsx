import { RULE_LEVEL, type TRuleSummary } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";
import { CHIP_TONE, Chip } from "../../components/ui/Chip";
import { OutcomeCounts } from "../../components/ui/OutcomeCounts";
import { POLICY_MESSAGE } from "../../messages/policy/message";

type TRulesTableProps = { rules: ReadonlyArray<TRuleSummary> };

const HEADER_CELL =
	"px-3 py-2 text-left font-mono text-caption font-medium uppercase tracking-wide text-muted";
const TRAILING_SENTENCE = /\.$/;

export const RulesTable: FC<TRulesTableProps> = (props): ReactElement => (
	<div className="-mx-5 overflow-x-auto">
		<table className="w-full min-w-[560px] text-small">
			<thead>
				<tr className="border-b border-grid">
					<th scope="col" className={`${HEADER_CELL} pl-5`}>
						{POLICY_MESSAGE.RULE}
					</th>
					<th scope="col" className={HEADER_CELL}>
						{POLICY_MESSAGE.DESCRIPTION}
					</th>
					<th scope="col" className={`${HEADER_CELL} pr-5`}>
						{POLICY_MESSAGE.OUTCOMES}
					</th>
				</tr>
			</thead>
			<tbody>
				{A.map(props.rules, (rule) => (
					<tr key={rule.ruleId} className="border-b border-grid align-top last:border-b-0">
						<td className="whitespace-nowrap px-3 py-2.5 pl-5">
							<span className="font-mono font-medium text-slate">{rule.ruleId}</span>
							{rule.level === RULE_LEVEL.WARNING ? (
								<span className="mt-0.5 block">
									<Chip tone={CHIP_TONE.QUIET} mono>
										{rule.level}
									</Chip>
								</span>
							) : null}
						</td>
						<td className="px-3 py-2.5 text-slate">{rule.info.replace(TRAILING_SENTENCE, "")}</td>
						<td className="whitespace-nowrap px-3 py-2.5 pr-5">
							<OutcomeCounts counts={rule.counts} compact />
						</td>
					</tr>
				))}
			</tbody>
		</table>
	</div>
);
