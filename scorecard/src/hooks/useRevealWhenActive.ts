import { type RefCallback, useCallback } from "react";

const NEAREST: ScrollIntoViewOptions = { block: "nearest", inline: "nearest" };

export const useRevealWhenActive = <TElement extends HTMLElement>(active: boolean): RefCallback<TElement> =>
	useCallback(
		(element: TElement | null): void => {
			if (active && element !== null) {
				element.scrollIntoView?.(NEAREST);
			}
		},
		[active],
	);
