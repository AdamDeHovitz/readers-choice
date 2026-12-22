"use server";

import * as rankings from "@/server/operations/rankings";
import { serverAction } from "@/app/_operations/server-action";

export const saveMyRanking = serverAction(rankings.saveMyRanking);
export const getBookReaders = serverAction(rankings.getBookReaders);
