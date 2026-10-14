import { BLUEPRINT_COLOR, BLUEPRINT_FONT } from "@cpk/blueprint";
import type { TSloAlarm } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";
import { formatMultiplier, formatWindow } from "../../lib/format";
import { SLO_MESSAGE } from "../../messages/slo/message";
import { AXIS_TICKS, CHART, chartHeight, severityLabel, xOf } from "./slo-model";

type TWindowChartProps = { alarms: ReadonlyArray<TSloAlarm> };

const BAR = { LONG: 14, SHORT: 10, GAP: 4 } as const;

export const WindowChart: FC<TWindowChartProps> = (props): ReactElement => {
	const height = chartHeight(A.length(props.alarms));
	const axisY = height - CHART.AXIS + 6;
	return (
		<svg
			viewBox={`0 0 ${CHART.WIDTH} ${height}`}
			className="h-auto w-full"
			role="img"
			aria-label={SLO_MESSAGE.WINDOWS_CHART}
		>
			{A.map(AXIS_TICKS, (tick) => (
				<g key={tick}>
					<line
						x1={xOf(tick)}
						x2={xOf(tick)}
						y1={CHART.TOP - 4}
						y2={axisY}
						stroke={BLUEPRINT_COLOR.GRID}
						strokeDasharray="3 3"
					/>
					<text
						x={xOf(tick)}
						y={axisY + 16}
						textAnchor="middle"
						fontSize="11"
						fontFamily={BLUEPRINT_FONT.MONO}
						fill={BLUEPRINT_COLOR.MUTED}
					>
						{formatWindow(tick)}
					</text>
				</g>
			))}
			{A.mapWithIndex(props.alarms, (index, alarm) => {
				const top = CHART.TOP + index * CHART.ROW_HEIGHT;
				const start = xOf(CHART.MIN_MINUTES);
				return (
					<g key={alarm.longAlarm}>
						<text
							x={0}
							y={top + 14}
							fontSize="12"
							fontWeight="600"
							fontFamily={BLUEPRINT_FONT.SANS}
							fill={BLUEPRINT_COLOR.SLATE}
						>
							{severityLabel(alarm.severity)} {formatMultiplier(alarm.burnRate)}
						</text>
						<text
							x={0}
							y={top + 30}
							fontSize="11"
							fontFamily={BLUEPRINT_FONT.MONO}
							fill={BLUEPRINT_COLOR.MUTED}
						>
							{formatWindow(alarm.longWindowMinutes)} + {formatWindow(alarm.shortWindowMinutes)}
						</text>
						<rect
							x={start}
							y={top + 2}
							width={xOf(alarm.longWindowMinutes) - start}
							height={BAR.LONG}
							rx="2"
							fill={BLUEPRINT_COLOR.WASH}
							stroke={BLUEPRINT_COLOR.SLATE}
							strokeWidth="1.25"
						/>
						<rect
							x={start}
							y={top + 2 + BAR.LONG + BAR.GAP}
							width={xOf(alarm.shortWindowMinutes) - start}
							height={BAR.SHORT}
							rx="2"
							fill={BLUEPRINT_COLOR.SLATE}
						/>
						<text
							x={xOf(alarm.longWindowMinutes) + 6}
							y={top + 13}
							fontSize="10.5"
							fontFamily={BLUEPRINT_FONT.MONO}
							fill={BLUEPRINT_COLOR.SLATE}
						>
							{SLO_MESSAGE.LONG}
						</text>
						<text
							x={xOf(alarm.shortWindowMinutes) + 6}
							y={top + 29}
							fontSize="10.5"
							fontFamily={BLUEPRINT_FONT.MONO}
							fill={BLUEPRINT_COLOR.SLATE}
						>
							{SLO_MESSAGE.SHORT}
						</text>
					</g>
				);
			})}
		</svg>
	);
};
