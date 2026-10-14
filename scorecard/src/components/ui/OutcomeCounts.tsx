import { STATUS_KIND } from "@cpk/blueprint";
import type { TOutcomeCounts } from "@cpk/contracts";
import type { FC, ReactElement } from "react";
import { formatNumber } from "../../lib/format";
import { POLICY_MESSAGE } from "../../messages/policy/message";
import { StatusGlyph } from "./StatusGlyph";

type TOutcomeCountsProps = {
	counts: TOutcomeCounts;
	compact?: boolean;
};

export const OutcomeCounts: FC<TOutcomeCountsProps> = (props): ReactElement => {
	const failing = props.counts.fail + props.counts.warning;
	const labelClass = props.compact === true ? "sr-only" : "text-muted";
	return (
		<span
			className={`tabular relative inline-flex items-center gap-x-3 gap-y-1 text-small text-slate ${props.compact === true ? "flex-nowrap whitespace-nowrap" : "flex-wrap"}`}
		>
			<span className="inline-flex items-center gap-1">
				<StatusGlyph kind={STATUS_KIND.PASS} size={14} />
				{formatNumber(props.counts.pass)}
				<span className={labelClass}>{POLICY_MESSAGE.PASSED}</span>
			</span>
			<span className="inline-flex items-center gap-1">
				<StatusGlyph kind={STATUS_KIND.WARN} size={14} />
				{formatNumber(props.counts.acknowledged)}
				<span className={labelClass}>{POLICY_MESSAGE.ACKNOWLEDGED}</span>
			</span>
			<span className="inline-flex items-center gap-1">
				<StatusGlyph kind={STATUS_KIND.FAIL} size={14} />
				{formatNumber(failing)}
				<span className={labelClass}>{POLICY_MESSAGE.FAILING}</span>
			</span>
		</span>
	);
};
