"use server";

import * as calendar from "@/server/operations/calendar";
import { serverAction } from "@/app/_operations/server-action";

export const getCalendarFeed = serverAction(calendar.getCalendarFeed);
export const resetCalendarFeed = serverAction(calendar.resetCalendarFeed);
