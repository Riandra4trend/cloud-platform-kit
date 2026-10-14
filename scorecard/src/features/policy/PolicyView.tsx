import { STATUS_KIND } from "@cpk/blueprint";
import type { TEnvironmentReport } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";
import { SearchField, Segmented } from "../../components/ui/Controls";
import { OutcomeCounts } from "../../components/ui/OutcomeCounts";
import { PageHeader } from "../../components/ui/PageHeader";
import { Panel } from "../../components/ui/Panel";
import { EmptyState } from "../../components/ui/States";
import { StatusGlyph } from "../../components/ui/StatusGlyph";
import { POLICY_MESSAGE } from "../../messages/policy/message";
import { STATE_MESSAGE } from "../../messages/states/message";
import { FindingsList } from "./FindingsList";
import { RulesTable } from "./RulesTable";
import { OUTCOME_FILTER, PACK_FILTER, usePolicyFilters } from "./usePolicyFilters";

type TPolicyViewProps = { environment: TEnvironmentReport };

const PACK_OPTIONS = [
	{ value: PACK_FILTER.ALL, label: POLICY_MESSAGE.ALL_PACKS },
	{ value: PACK_FILTER.AWS_SOLUTIONS, label: PACK_FILTER.AWS_SOLUTIONS },
	{ value: PACK_FILTER.PLATFORM, label: PACK_FILTER.PLATFORM },
];

const OUTCOME_OPTIONS = [
	{ value: OUTCOME_FILTER.ALL, label: POLICY_MESSAGE.RULES },
	{ value: OUTCOME_FILTER.ACKNOWLEDGED, label: POLICY_MESSAGE.ACKNOWLEDGED_ONLY },
];

export const PolicyView: FC<TPolicyViewProps> = (props): ReactElement => {
	const filters = usePolicyFilters(props.environment);
	const schema = props.environment.policy.schemaValidation;
	const empty = A.isEmpty(filters.rules) && A.isEmpty(filters.findings);
	return (
		<>
			<PageHeader
				title={`${POLICY_MESSAGE.TITLE}: ${props.environment.label}`}
				lead={POLICY_MESSAGE.LEAD}
				aside={<OutcomeCounts counts={props.environment.policy.totals} />}
			/>
			<div className="flex flex-wrap items-center gap-3">
				<SearchField label={POLICY_MESSAGE.SEARCH} value={filters.query} onChange={filters.setQuery} />
				<Segmented
					label={POLICY_MESSAGE.PACK}
					options={PACK_OPTIONS}
					value={filters.pack}
					onChange={filters.setPack}
				/>
				<Segmented
					label={POLICY_MESSAGE.OUTCOMES}
					options={OUTCOME_OPTIONS}
					value={filters.outcome}
					onChange={filters.setOutcome}
				/>
			</div>
			{empty ? (
				<EmptyState
					title={STATE_MESSAGE.NO_MATCHES_TITLE}
					body={STATE_MESSAGE.NO_MATCHES_BODY}
					actionLabel={STATE_MESSAGE.CLEAR_FILTERS}
					onAction={filters.clear}
				/>
			) : (
				<div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
					<Panel id="rules" title={`${POLICY_MESSAGE.RULES} (${A.length(filters.rules)})`}>
						<RulesTable rules={filters.rules} />
					</Panel>
					<Panel id="findings" title={`${POLICY_MESSAGE.ACKNOWLEDGED_TITLE} (${A.length(filters.findings)})`}>
						<FindingsList findings={filters.findings} />
					</Panel>
				</div>
			)}
			<p className="flex items-center gap-2 text-small text-slate">
				<StatusGlyph kind={STATUS_KIND.PASS} size={16} />
				<span className="font-medium">{POLICY_MESSAGE.SCHEMA}:</span>
				<span className="font-mono">{schema.conclusion}</span>
				<span className="text-muted">{POLICY_MESSAGE.SCHEMA_DETAIL}</span>
			</p>
		</>
	);
};
