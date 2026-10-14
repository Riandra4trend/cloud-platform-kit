import type { TPlatformReport } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";
import { match } from "ts-pattern";
import { AppShell } from "./components/layout/AppShell";
import { TopBar } from "./components/layout/TopBar";
import { ErrorState, LoadingState } from "./components/ui/States";
import { ArchitectureView } from "./features/architecture/ArchitectureView";
import { CostView } from "./features/cost/CostView";
import { EnvironmentsView } from "./features/environments/EnvironmentsView";
import { OverviewView } from "./features/overview/OverviewView";
import { PolicyView } from "./features/policy/PolicyView";
import { ResourcesView } from "./features/resources/ResourcesView";
import { SloView } from "./features/slo/SloView";
import { REPORT_ERROR, REPORT_STATUS, type TReportError, usePlatformReport } from "./hooks/usePlatformReport";
import { type TRouter, useRoute } from "./hooks/useRoute";
import { VIEW } from "./lib/routes";
import { STATE_MESSAGE } from "./messages/states/message";

const errorText = (reason: TReportError): string =>
	match(reason)
		.with(REPORT_ERROR.MISSING, () => STATE_MESSAGE.ERROR_MISSING)
		.with(REPORT_ERROR.INVALID, () => STATE_MESSAGE.ERROR_INVALID)
		.with(REPORT_ERROR.UNREACHABLE, () => STATE_MESSAGE.ERROR_UNREACHABLE)
		.exhaustive();

type TReadyAppProps = { report: TPlatformReport; router: TRouter };

const ReadyApp: FC<TReadyAppProps> = (props): ReactElement => {
	const route = props.router.route;
	const navigate = props.router.navigate;
	const environment =
		A.find(props.report.environments, (entry) => entry.name === route.environment) ??
		A.head(props.report.environments);
	if (environment === undefined || environment === null) {
		return <ErrorState body={STATE_MESSAGE.ERROR_INVALID} onRetry={() => window.location.reload()} />;
	}
	const view = match(route.view)
		.with(VIEW.OVERVIEW, () => (
			<OverviewView environment={environment} onShowPolicy={() => navigate({ view: VIEW.POLICY })} />
		))
		.with(VIEW.ARCHITECTURE, () => <ArchitectureView environment={environment} />)
		.with(VIEW.POLICY, () => <PolicyView environment={environment} />)
		.with(VIEW.RESOURCES, () => <ResourcesView environment={environment} />)
		.with(VIEW.SLO, () => <SloView environment={environment} />)
		.with(VIEW.ENVIRONMENTS, () => <EnvironmentsView report={props.report} />)
		.with(VIEW.COST, () => <CostView environment={environment} />)
		.exhaustive();
	return (
		<AppShell
			route={route}
			report={props.report}
			onNavigate={(next) => navigate({ view: next })}
			topBar={<TopBar environment={environment} onEnvironment={(name) => navigate({ environment: name })} />}
		>
			{view}
		</AppShell>
	);
};

export const App: FC = (): ReactElement => {
	const router = useRoute();
	const { state, retry } = usePlatformReport();
	const shell = (content: ReactElement): ReactElement => (
		<AppShell route={router.route} report={null} onNavigate={(next) => router.navigate({ view: next })}>
			{content}
		</AppShell>
	);
	return match(state)
		.with({ status: REPORT_STATUS.LOADING }, () => shell(<LoadingState />))
		.with({ status: REPORT_STATUS.ERROR }, (failed) =>
			shell(<ErrorState body={errorText(failed.reason)} onRetry={retry} />),
		)
		.with({ status: REPORT_STATUS.READY }, (ready) => <ReadyApp report={ready.report} router={router} />)
		.exhaustive();
};
