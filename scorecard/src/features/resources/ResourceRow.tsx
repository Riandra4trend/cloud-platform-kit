import { RESOURCE_CATEGORY, type TResource } from "@cpk/contracts";
import { A, D, G } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";
import { CHIP_TONE, Chip } from "../../components/ui/Chip";
import { OutcomeCounts } from "../../components/ui/OutcomeCounts";
import { shortPath } from "../../lib/format";
import { RESOURCES_MESSAGE } from "../../messages/resources/message";

type TResourceRowProps = { resource: TResource };

const VISIBLE_FACTS = 3;
const SERVICE_PREFIX = "AWS::";

const factText = (key: string, value: string | number | boolean): string =>
	G.isBoolean(value) ? `${key}: ${value ? "on" : "off"}` : `${key}: ${value}`;

export const ResourceRow: FC<TResourceRowProps> = (props): ReactElement => {
	const facts = A.take(D.toPairs(props.resource.facts), VISIBLE_FACTS);
	const counts = props.resource.checks;
	const checked = counts.pass + counts.acknowledged + counts.warning + counts.fail > 0;
	return (
		<tr className="border-b border-grid align-top last:border-b-0">
			<td className="whitespace-nowrap px-3 py-2.5 pl-5 font-mono text-caption text-slate">
				{props.resource.type.replace(SERVICE_PREFIX, "")}
			</td>
			<td
				className="max-w-[230px] truncate px-3 py-2.5 font-mono text-caption text-muted"
				title={props.resource.path}
			>
				{shortPath(props.resource.path)}
			</td>
			<td className="px-3 py-2.5">
				<Chip
					tone={props.resource.category === RESOURCE_CATEGORY.COMPUTE ? CHIP_TONE.COMPUTE : CHIP_TONE.NEUTRAL}
				>
					{props.resource.category}
				</Chip>
			</td>
			<td className="px-3 py-2.5">
				<Chip tone={CHIP_TONE.QUIET}>{props.resource.classification ?? RESOURCES_MESSAGE.UNCLASSIFIED}</Chip>
			</td>
			<td className="max-w-[300px] px-3 py-2.5">
				<span className="flex flex-wrap gap-1">
					{A.map(facts, ([key, value]) => (
						<Chip key={key} mono>
							{factText(key, value)}
						</Chip>
					))}
				</span>
			</td>
			<td className="whitespace-nowrap px-3 py-2.5 pr-5">
				{checked ? (
					<OutcomeCounts counts={props.resource.checks} compact />
				) : (
					<span className="text-caption text-muted">{RESOURCES_MESSAGE.NO_RULES}</span>
				)}
			</td>
		</tr>
	);
};
