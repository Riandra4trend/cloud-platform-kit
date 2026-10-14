import { STATUS_KIND } from "@cpk/blueprint";
import { DATA_CLASSIFICATION, type TEnvironmentReport } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";
import { Panel } from "../../components/ui/Panel";
import { StatusGlyph } from "../../components/ui/StatusGlyph";
import { RESIDENCY_MESSAGE } from "../../messages/overview/message";

type TResidencyPanelProps = { environment: TEnvironmentReport };

export const ResidencyPanel: FC<TResidencyPanelProps> = (props): ReactElement => {
	const residency = props.environment.residency;
	const approved = A.filter(residency.stacks, (stack) => stack.approved);
	const publicOrigins = A.filter(
		residency.edgeOrigins,
		(origin) => origin.classification === DATA_CLASSIFICATION.PUBLIC,
	);
	return (
		<Panel id="residency" title={RESIDENCY_MESSAGE.TITLE} lead={RESIDENCY_MESSAGE.LEAD}>
			<dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
				<div>
					<dt className="font-mono text-caption uppercase tracking-wide text-muted">
						{RESIDENCY_MESSAGE.APPROVED}
					</dt>
					{A.map(residency.approvedRegions, (region) => (
						<dd key={region.region} className="mt-1 text-small text-slate">
							<span className="font-mono font-medium">{region.region}</span>{" "}
							<span className="text-muted">
								{region.basis}
								{region.reference === null ? "" : `, ${region.reference}`}
							</span>
						</dd>
					))}
				</div>
				<div>
					<dt className="font-mono text-caption uppercase tracking-wide text-muted">
						{RESIDENCY_MESSAGE.GUARD}
					</dt>
					<dd className="mt-1 text-small text-slate">{RESIDENCY_MESSAGE.GUARD_DETAIL}</dd>
				</div>
				<div className="flex items-start gap-2">
					<StatusGlyph
						kind={A.length(approved) === A.length(residency.stacks) ? STATUS_KIND.PASS : STATUS_KIND.FAIL}
					/>
					<span className="text-small text-slate">
						<span className="tabular font-semibold">
							{A.length(approved)}/{A.length(residency.stacks)}
						</span>{" "}
						{RESIDENCY_MESSAGE.STACKS}
					</span>
				</div>
				<div className="flex items-start gap-2">
					<StatusGlyph
						kind={
							A.length(publicOrigins) === A.length(residency.edgeOrigins)
								? STATUS_KIND.PASS
								: STATUS_KIND.FAIL
						}
					/>
					<span className="text-small text-slate">
						<span className="tabular font-semibold">
							{A.length(publicOrigins)}/{A.length(residency.edgeOrigins)}
						</span>{" "}
						{RESIDENCY_MESSAGE.ORIGINS}
					</span>
				</div>
			</dl>
		</Panel>
	);
};
