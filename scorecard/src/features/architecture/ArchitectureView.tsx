import { REPORT_FILE, type TEnvironmentReport } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";
import { PageHeader } from "../../components/ui/PageHeader";
import { ARCHITECTURE_MESSAGE } from "../../messages/architecture/message";

type TArchitectureViewProps = { environment: TEnvironmentReport };

type TDrawnFact = { label: string; value: string };

const drawnFacts = (environment: TEnvironmentReport): ReadonlyArray<TDrawnFact> => {
	const facts = environment.facts;
	return [
		{ label: ARCHITECTURE_MESSAGE.ZONES, value: String(A.length(facts.availabilityZones)) },
		{ label: ARCHITECTURE_MESSAGE.NAT, value: String(facts.natGateways) },
		{
			label: ARCHITECTURE_MESSAGE.ENDPOINTS,
			value: String(A.length(facts.interfaceEndpoints) + A.length(facts.gatewayEndpoints)),
		},
		{
			label: ARCHITECTURE_MESSAGE.STANDBY,
			value: facts.multiAz ? ARCHITECTURE_MESSAGE.PRESENT : ARCHITECTURE_MESSAGE.ABSENT,
		},
		{ label: ARCHITECTURE_MESSAGE.WAF, value: facts.wafMode },
		{
			label: ARCHITECTURE_MESSAGE.TASKS,
			value: `${facts.minTasks} ${ARCHITECTURE_MESSAGE.TO} ${facts.maxTasks}`,
		},
	];
};

export const ArchitectureView: FC<TArchitectureViewProps> = (props): ReactElement => {
	const source = `./${REPORT_FILE.DIRECTORY}/${props.environment.diagram}`;
	return (
		<>
			<PageHeader
				title={`${ARCHITECTURE_MESSAGE.TITLE}: ${props.environment.label}`}
				lead={ARCHITECTURE_MESSAGE.LEAD}
				aside={
					<a
						href={source}
						target="_blank"
						rel="noreferrer"
						className="rounded-sharp border border-grid bg-panel px-3 py-1.5 text-small font-medium text-slate hover:bg-wash"
					>
						{ARCHITECTURE_MESSAGE.OPEN_FULL_SIZE}
					</a>
				}
			/>
			<figure className="overflow-x-auto rounded-soft border border-grid bg-panel">
				<img
					src={source}
					alt={`${ARCHITECTURE_MESSAGE.DIAGRAM_ALT}: ${props.environment.label}`}
					width={1280}
					height={816}
					className="h-auto w-full min-w-[960px]"
				/>
			</figure>
			<dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
				{A.map(drawnFacts(props.environment), (fact) => (
					<div key={fact.label} className="rounded-soft border border-grid bg-panel px-4 py-3">
						<dt className="font-mono text-caption uppercase tracking-wide text-muted">{fact.label}</dt>
						<dd className="tabular mt-1 text-lead font-semibold text-slate">{fact.value}</dd>
					</div>
				))}
			</dl>
		</>
	);
};
