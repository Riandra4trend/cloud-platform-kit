import { ENVIRONMENT_NAMES, type TEnvironmentName, type TEnvironmentReport } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";
import { ENVIRONMENT_SHORT_LABEL, SHELL_MESSAGE } from "../../messages/shell/message";
import { Segmented } from "../ui/Controls";

type TTopBarProps = {
	environment: TEnvironmentReport;
	onEnvironment: (name: TEnvironmentName) => void;
};

const isEnvironment = (value: string): value is TEnvironmentName =>
	A.includes(ENVIRONMENT_NAMES as ReadonlyArray<string>, value);

export const TopBar: FC<TTopBarProps> = (props): ReactElement => (
	<div className="flex flex-wrap items-center justify-between gap-3 border-b border-grid bg-panel/90 px-4 py-3 backdrop-blur sm:px-8">
		<div className="flex flex-wrap items-center gap-3">
			<span className="font-mono text-caption uppercase tracking-wide text-muted">
				{SHELL_MESSAGE.ENVIRONMENT}
			</span>
			<Segmented
				label={SHELL_MESSAGE.ENVIRONMENT}
				value={props.environment.name}
				options={A.map(ENVIRONMENT_NAMES, (name) => ({ value: name, label: ENVIRONMENT_SHORT_LABEL[name] }))}
				onChange={(value) => {
					if (isEnvironment(value)) {
						props.onEnvironment(value);
					}
				}}
			/>
		</div>
		<dl className="flex flex-wrap items-center gap-x-5 gap-y-1 text-small">
			<div className="flex items-center gap-1.5">
				<dt className="sr-only">{SHELL_MESSAGE.REGION_NAME}</dt>
				<dd className="font-mono text-slate">{props.environment.region}</dd>
				<dd className="text-muted">{SHELL_MESSAGE.REGION_NAME}</dd>
			</div>
			<div className="flex items-center gap-1.5">
				<dt className="text-muted">{SHELL_MESSAGE.ACCOUNT}</dt>
				<dd className="font-mono text-slate">{props.environment.account}</dd>
			</div>
		</dl>
	</div>
);
