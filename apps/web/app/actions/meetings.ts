"use server";

import * as meetings from "@/server/operations/meetings";
import { serverAction } from "@/app/_operations/server-action";

export const createMeeting = serverAction(meetings.createMeeting);
export const logPastMeeting = serverAction(meetings.logPastMeeting);
export const updateMeeting = serverAction(meetings.updateMeeting);
export const deleteMeeting = serverAction(meetings.deleteMeeting);
export const updateBookOption = serverAction(meetings.updateBookOption);
export const finalizeMeeting = serverAction(meetings.finalizeMeeting);
