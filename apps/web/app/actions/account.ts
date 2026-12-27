"use server";

import * as account from "@/server/operations/account";
import { serverAction } from "@/app/_operations/server-action";

export const deleteAccount = serverAction(account.deleteAccount);
export const resendVerification = serverAction(account.resendVerification);
