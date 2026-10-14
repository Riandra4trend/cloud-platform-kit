import cdkJson from "../../../cdk.json" with { type: "json" };

export const CDK_CONTEXT: Readonly<Record<string, unknown>> = cdkJson.context;
