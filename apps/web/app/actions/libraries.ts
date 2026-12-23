"use server";

import * as libraries from "@/server/operations/libraries";
import { serverAction } from "@/app/_operations/server-action";

export const searchLibraries = serverAction(libraries.searchLibraries);
export const addLibrary = serverAction(libraries.addLibrary);
export const removeLibrary = serverAction(libraries.removeLibrary);
