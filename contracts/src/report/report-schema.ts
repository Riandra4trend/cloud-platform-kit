import { z } from "zod";
import { environmentReportSchema } from "./environment-schema";

export const REPORT_FILE = {
	DIRECTORY: "data",
	NAME: "platform-report.json",
	DIAGRAMS: "diagrams",
} as const;

export const platformReportSchema = z.object({
	product: z.object({ name: z.string().min(1), version: z.string().min(1) }),
	generatedAt: z.string().min(1),
	toolchain: z.object({ awsCdkLib: z.string(), cdkNag: z.string(), node: z.string() }),
	environments: z.array(environmentReportSchema).min(1),
});
export type TPlatformReport = z.infer<typeof platformReportSchema>;
