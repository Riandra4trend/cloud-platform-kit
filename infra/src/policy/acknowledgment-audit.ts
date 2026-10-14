import { CHECK_OUTCOME, CHECK_PACK } from "@cpk/contracts";
import { A, D, G } from "@mobily/ts-belt";
import { Validations } from "aws-cdk-lib";
import type { IConstruct } from "constructs";
import type { TLedgerEntry } from "./ledger";

export type TDeclaredAcknowledgment = {
	scopePath: string;
	ruleId: string;
	reason: string;
};

const ANNOTATION_PREFIX = /^annotation::/i;
const AUDITED_PREFIXES = [`${CHECK_PACK.AWS_SOLUTIONS}-`, `${CHECK_PACK.PLATFORM}-`] as const;
const PATH_SEPARATOR = "/";

const isAudited = (ruleId: string): boolean =>
	A.some(AUDITED_PREFIXES, (prefix) => ruleId.startsWith(prefix));

export const declaredAcknowledgments = (root: IConstruct): ReadonlyArray<TDeclaredAcknowledgment> =>
	A.flat(
		A.map(root.node.findAll(), (construct) =>
			A.flat(
				A.map(
					A.filter(
						construct.node.metadata,
						(entry) => entry.type === Validations.ACKNOWLEDGED_RULES_METADATA_KEY && G.isObject(entry.data),
					),
					(entry) =>
						A.map(D.toPairs(entry.data as Record<string, string>), ([key, reason]) => ({
							scopePath: construct.node.path,
							ruleId: key.replace(ANNOTATION_PREFIX, ""),
							reason,
						})),
				),
			),
		),
	);

const covers = (declared: TDeclaredAcknowledgment, entry: TLedgerEntry): boolean =>
	entry.outcome === CHECK_OUTCOME.ACKNOWLEDGED &&
	entry.ruleId === declared.ruleId &&
	(entry.resourcePath === declared.scopePath ||
		entry.resourcePath.startsWith(`${declared.scopePath}${PATH_SEPARATOR}`));

export const staleAcknowledgments = (
	root: IConstruct,
	ledger: ReadonlyArray<TLedgerEntry>,
): ReadonlyArray<TDeclaredAcknowledgment> =>
	A.filter(
		declaredAcknowledgments(root),
		(declared) => isAudited(declared.ruleId) && !A.some(ledger, (entry) => covers(declared, entry)),
	);
