"use server";

import * as moderation from "@/server/operations/moderation";
import { serverAction } from "@/app/_operations/server-action";

export const report = serverAction(moderation.report);
export const resolveReport = serverAction(moderation.resolveReport);
