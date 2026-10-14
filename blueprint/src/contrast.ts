import { A } from "@mobily/ts-belt";

const HEX_COLOR = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i;
const SRGB_THRESHOLD = 0.04045;
const LUMINANCE_OFFSET = 0.05;
const CHANNEL_WEIGHTS = [0.2126, 0.7152, 0.0722] as const;

const linearChannel = (channel: number): number => {
	const scaled = channel / 255;
	return scaled <= SRGB_THRESHOLD ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
};

export const parseHex = (hex: string): readonly [number, number, number] => {
	const parts = HEX_COLOR.exec(hex);
	if (parts === null) {
		throw new RangeError(hex);
	}
	return [
		Number.parseInt(parts[1] ?? "0", 16),
		Number.parseInt(parts[2] ?? "0", 16),
		Number.parseInt(parts[3] ?? "0", 16),
	];
};

export const relativeLuminance = (hex: string): number =>
	A.reduce(
		A.zip(parseHex(hex), CHANNEL_WEIGHTS),
		0,
		(total, [channel, weight]) => total + linearChannel(channel) * weight,
	);

export const contrastRatio = (foreground: string, background: string): number => {
	const first = relativeLuminance(foreground);
	const second = relativeLuminance(background);
	const lighter = Math.max(first, second);
	const darker = Math.min(first, second);
	return (lighter + LUMINANCE_OFFSET) / (darker + LUMINANCE_OFFSET);
};
