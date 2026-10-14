import type { TEnvironmentReport } from "@cpk/contracts";
import type { FC, ReactElement } from "react";
import { PageHeader } from "../../components/ui/PageHeader";
import { OVERVIEW_MESSAGE } from "../../messages/overview/message";
import { AcknowledgedPanel } from "./AcknowledgedPanel";
import { OverviewTiles } from "./OverviewTiles";
import { ResidencyPanel } from "./ResidencyPanel";
import { SafeguardsPanel } from "./SafeguardsPanel";
import { StacksPanel } from "./StacksPanel";

type TOverviewViewProps = {
	environment: TEnvironmentReport;
	onShowPolicy: () => void;
};

const ACKNOWLEDGED_PREVIEW = 6;

export const OverviewView: FC<TOverviewViewProps> = (props): ReactElement => (
	<>
		<PageHeader
			title={`${OVERVIEW_MESSAGE.TITLE}: ${props.environment.label}`}
			lead={OVERVIEW_MESSAGE.LEAD}
		/>
		<OverviewTiles environment={props.environment} />
		<div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
			<div className="flex min-w-0 flex-col gap-6">
				<StacksPanel environment={props.environment} />
				<ResidencyPanel environment={props.environment} />
			</div>
			<SafeguardsPanel environment={props.environment} />
		</div>
		<AcknowledgedPanel
			environment={props.environment}
			onSeeAll={props.onShowPolicy}
			limit={ACKNOWLEDGED_PREVIEW}
		/>
	</>
);
