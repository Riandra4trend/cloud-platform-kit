import { A } from "@mobily/ts-belt";
import { type FC, type ReactElement, useId } from "react";

type TSearchFieldProps = {
	label: string;
	value: string;
	onChange: (value: string) => void;
};

export const SearchField: FC<TSearchFieldProps> = (props): ReactElement => (
	<label className="flex min-w-0 basis-full items-center gap-2 rounded-sharp border border-grid bg-panel px-3 py-1.5 focus-within:border-sky sm:max-w-xs sm:flex-1 sm:basis-auto">
		<svg
			width="14"
			height="14"
			viewBox="0 0 16 16"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.6"
			aria-hidden="true"
			className="text-muted"
		>
			<circle cx="7" cy="7" r="4.5" />
			<path d="M10.5 10.5L14 14" strokeLinecap="round" />
		</svg>
		<span className="sr-only">{props.label}</span>
		<input
			type="search"
			value={props.value}
			placeholder={props.label}
			onChange={(event) => props.onChange(event.target.value)}
			className="w-full min-w-0 bg-transparent text-small text-slate outline-none placeholder:text-muted"
		/>
	</label>
);

export type TOption = { value: string; label: string };

type TSegmentedProps = {
	label: string;
	options: ReadonlyArray<TOption>;
	value: string;
	onChange: (value: string) => void;
};

export const Segmented: FC<TSegmentedProps> = (props): ReactElement => {
	const name = useId();
	return (
		<div
			role="radiogroup"
			aria-label={props.label}
			className="inline-flex flex-wrap rounded-sharp border border-grid bg-panel p-0.5"
		>
			{A.map(props.options, (option) => {
				const selected = option.value === props.value;
				return (
					<label
						key={option.value}
						className={`relative rounded-sharp px-3 py-1 text-small font-medium motion-safe:transition-colors ${selected ? "bg-slate text-white" : "text-slate hover:bg-wash"}`}
					>
						<input
							type="radio"
							name={name}
							value={option.value}
							checked={selected}
							onChange={() => props.onChange(option.value)}
							className="absolute inset-0 m-0 cursor-pointer appearance-none rounded-sharp bg-transparent"
						/>
						{option.label}
					</label>
				);
			})}
		</div>
	);
};
