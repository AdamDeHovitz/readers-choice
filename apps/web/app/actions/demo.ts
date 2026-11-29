"use server";

import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { signIn } from "@/auth";
import { DEMO_CLUB_ID } from "@/server/demo/ids";

/**
 * Sign in as the shared, read-only demo account and open the demo club
 * (app/demo/page.tsx). Replaces any session the browser had.
 */
export async function enterDemo(): Promise<void> {
  try {
    await signIn("demo", { redirectTo: `/book-clubs/${DEMO_CLUB_ID}` });
  } catch (error) {
    // Not built yet, or rate limited. Success throws Next's redirect.
    if (error instanceof AuthError) redirect("/demo?unavailable=1");
    throw error;
  }
}
