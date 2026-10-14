import { A } from "@mobily/ts-belt";
import { Validations } from "aws-cdk-lib";
import type { IConstruct } from "constructs";

export type TAcknowledgment = {
	readonly id: string;
	readonly reason: string;
};

export const acknowledge = (scope: IConstruct, ...entries: ReadonlyArray<TAcknowledgment>): void => {
	A.forEach(entries, (entry) => {
		Validations.of(scope).acknowledge({ id: entry.id, reason: entry.reason });
	});
};
