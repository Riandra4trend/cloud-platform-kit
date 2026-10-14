import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { A } from "@mobily/ts-belt";
import { parse } from "yaml";
import type { TWorkflow, TWorkflowFile } from "./workflow-model";

const WORKFLOW_FILE = /\.ya?ml$/;

export const parseWorkflow = (path: string, text: string): TWorkflowFile => ({
	path,
	text,
	workflow: (parse(text) ?? {}) as TWorkflow,
});

export const loadWorkflows = (directory: string): ReadonlyArray<TWorkflowFile> =>
	A.map(
		A.filter(readdirSync(directory), (name) => WORKFLOW_FILE.test(name)),
		(name) => parseWorkflow(join(directory, name), readFileSync(join(directory, name), "utf8")),
	);
