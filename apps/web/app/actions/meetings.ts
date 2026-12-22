"use server";

import * as meetings from "@/server/operations/meetings";
import { serverAction } from "@/app/_operations/server-action";

export const createMeeting = serverAction(meetings.createMeeting);
export const logPastMeeting = serverAction(meetings.logPastMeeting);
export const updateMeeting = serverAction(meetings.updateMeeting);
export const deleteMeeting = serverAction(meetings.deleteMeeting);
export const updateBookOption = serverAction(meetings.updateBookOption);
export const finalizeMeeting = serverAction(meetings.finalizeMeeting);
export const getMeetingResults = serverAction(meetings.getMeetingResults);
export const setVote = serverAction(meetings.setVote);
export const setVotingMethod = serverAction(meetings.setVotingMethod);
export const saveRanking = serverAction(meetings.saveRanking);
export const nominateBook = serverAction(meetings.nominateBook);
export const updateNominationNote = serverAction(meetings.updateNominationNote);
