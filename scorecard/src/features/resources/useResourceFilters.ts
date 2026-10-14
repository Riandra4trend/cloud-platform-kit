import type { TEnvironmentReport, TResource } from "@cpk/contracts";
import { A } from "@mobily/ts-belt";
import { useMemo, useState } from "react";

export const ALL = "all";

export type TResourceFilters = {
	query: string;
	layer: string;
	classification: string;
	setQuery: (value: string) => void;
	setLayer: (value: string) => void;
	setClassification: (value: string) => void;
	clear: () => void;
	resources: ReadonlyArray<TResource>;
};

export const filterResources = (
	resources: ReadonlyArray<TResource>,
	query: string,
	layer: string,
	classification: string,
): ReadonlyArray<TResource> => {
	const needle = query.trim().toLowerCase();
	return A.filter(
		resources,
		(resource) =>
			(layer === ALL || resource.category === layer) &&
			(classification === ALL || resource.classification === classification) &&
			(needle === "" ||
				A.some([resource.type, resource.path, resource.stack], (value) =>
					value.toLowerCase().includes(needle),
				)),
	);
};

export const useResourceFilters = (environment: TEnvironmentReport): TResourceFilters => {
	const [query, setQuery] = useState("");
	const [layer, setLayer] = useState<string>(ALL);
	const [classification, setClassification] = useState<string>(ALL);
	const resources = useMemo(
		() => filterResources(environment.resources, query, layer, classification),
		[environment, query, layer, classification],
	);
	const clear = (): void => {
		setQuery("");
		setLayer(ALL);
		setClassification(ALL);
	};
	return { query, layer, classification, setQuery, setLayer, setClassification, clear, resources };
};
