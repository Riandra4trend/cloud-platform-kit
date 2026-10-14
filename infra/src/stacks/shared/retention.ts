import type { RetentionDays } from "aws-cdk-lib/aws-logs";

export const retentionDays = (days: number): RetentionDays => days as RetentionDays;
