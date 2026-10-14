import type { z } from "zod";
import { checkEnvironmentRules } from "./refinements";
import { environmentShapeSchema } from "./schema";

export const environmentConfigSchema = environmentShapeSchema.superRefine(checkEnvironmentRules);

export type TEnvironmentConfig = z.infer<typeof environmentConfigSchema>;
export type TEnvironmentInput = z.input<typeof environmentConfigSchema>;
