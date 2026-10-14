import { DATA_CLASSIFICATIONS, RESOURCE_CATEGORIES, type TEnvironmentReport } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";
import { SearchField } from "../../components/ui/Controls";
import { PageHeader } from "../../components/ui/PageHeader";
import { Panel } from "../../components/ui/Panel";
import { EmptyState } from "../../components/ui/States";
import { RESOURCES_MESSAGE } from "../../messages/resources/message";
import { STATE_MESSAGE } from "../../messages/states/message";
import { ResourceRow } from "./ResourceRow";
import { ALL, useResourceFilters } from "./useResourceFilters";

type TResourcesViewProps = { environment: TEnvironmentReport };

const HEADER_CELL =
	"px-3 py-2 text-left font-mono text-caption font-medium uppercase tracking-wide text-muted";
const SELECT = "rounded-sharp border border-grid bg-panel px-2 py-1.5 text-small text-slate";

export const ResourcesView: FC<TResourcesViewProps> = (props): ReactElement => {
	const filters = useResourceFilters(props.environment);
	const total = A.length(props.environment.resources);
	return (
		<>
			<PageHeader
				title={`${RESOURCES_MESSAGE.TITLE}: ${props.environment.label}`}
				lead={RESOURCES_MESSAGE.LEAD}
			/>
			<div className="flex flex-wrap items-center gap-3">
				<SearchField label={RESOURCES_MESSAGE.SEARCH} value={filters.query} onChange={filters.setQuery} />
				<label className="flex items-center gap-2 text-small text-muted">
					<span className="sr-only">{RESOURCES_MESSAGE.LAYER}</span>
					<select
						className={SELECT}
						value={filters.layer}
						onChange={(event) => filters.setLayer(event.target.value)}
					>
						<option value={ALL}>{RESOURCES_MESSAGE.ALL_LAYERS}</option>
						{A.map(RESOURCE_CATEGORIES, (category) => (
							<option key={category} value={category}>
								{category}
							</option>
						))}
					</select>
				</label>
				<label className="flex items-center gap-2 text-small text-muted">
					<span className="sr-only">{RESOURCES_MESSAGE.CLASSIFICATION}</span>
					<select
						className={SELECT}
						value={filters.classification}
						onChange={(event) => filters.setClassification(event.target.value)}
					>
						<option value={ALL}>{RESOURCES_MESSAGE.ALL_CLASSES}</option>
						{A.map(DATA_CLASSIFICATIONS, (classification) => (
							<option key={classification} value={classification}>
								{classification}
							</option>
						))}
					</select>
				</label>
				<p className="tabular ml-auto text-small text-muted">
					{RESOURCES_MESSAGE.SHOWING} {A.length(filters.resources)} {RESOURCES_MESSAGE.OF} {total}{" "}
					{RESOURCES_MESSAGE.RESOURCES}
				</p>
			</div>
			{A.isEmpty(filters.resources) ? (
				<EmptyState
					title={STATE_MESSAGE.NO_MATCHES_TITLE}
					body={STATE_MESSAGE.NO_MATCHES_BODY}
					actionLabel={STATE_MESSAGE.CLEAR_FILTERS}
					onAction={filters.clear}
				/>
			) : (
				<Panel id="inventory" title={RESOURCES_MESSAGE.TITLE}>
					<div className="-mx-5 overflow-x-auto">
						<table className="w-full min-w-[980px] text-small">
							<thead>
								<tr className="border-b border-grid">
									<th scope="col" className={`${HEADER_CELL} pl-5`}>
										{RESOURCES_MESSAGE.TYPE}
									</th>
									<th scope="col" className={HEADER_CELL}>
										{RESOURCES_MESSAGE.PATH}
									</th>
									<th scope="col" className={HEADER_CELL}>
										{RESOURCES_MESSAGE.LAYER}
									</th>
									<th scope="col" className={HEADER_CELL}>
										{RESOURCES_MESSAGE.CLASSIFICATION}
									</th>
									<th scope="col" className={HEADER_CELL}>
										{RESOURCES_MESSAGE.FACTS}
									</th>
									<th scope="col" className={`${HEADER_CELL} pr-5`}>
										{RESOURCES_MESSAGE.CHECKS}
									</th>
								</tr>
							</thead>
							<tbody>
								{A.map(filters.resources, (resource) => (
									<ResourceRow key={resource.path} resource={resource} />
								))}
							</tbody>
						</table>
					</div>
				</Panel>
			)}
		</>
	);
};
