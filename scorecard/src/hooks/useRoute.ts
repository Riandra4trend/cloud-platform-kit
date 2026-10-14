import { useCallback, useSyncExternalStore } from "react";
import { parseHash, type TRoute, toHash } from "../lib/routes";

const HASH_CHANGE = "hashchange";

const subscribe = (onChange: () => void): (() => void) => {
	window.addEventListener(HASH_CHANGE, onChange);
	return (): void => window.removeEventListener(HASH_CHANGE, onChange);
};

const currentHash = (): string => window.location.hash;
const serverHash = (): string => "";

export type TRouter = { route: TRoute; navigate: (next: Partial<TRoute>) => void };

export const useRoute = (): TRouter => {
	const hash = useSyncExternalStore(subscribe, currentHash, serverHash);
	const route = parseHash(hash);
	const navigate = useCallback(
		(next: Partial<TRoute>): void => {
			window.location.hash = toHash({ ...route, ...next });
			window.scrollTo({ top: 0 });
		},
		[route.environment, route.view],
	);
	return { route, navigate };
};
