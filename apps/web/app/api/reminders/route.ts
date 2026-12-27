import { NextResponse } from "next/server";
import { createAdminClient } from "@/server/db";
import { checkReceipts } from "@/server/notifications/receipts";
import { sendDueReminders } from "@/server/notifications/reminders";

// Sends the reminders that are due. Production's database calls it every five
// minutes (supabase/reminders-cron.sql); locally, `npm run reminders:send`.
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  // Not CRON_SECRET: the database keeps a copy of this one, and all it opens
  // is sending what's due anyway.
  const secret = process.env.REMINDERS_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const db = createAdminClient();
  const [reminders, receipts] = await Promise.allSettled([
    sendDueReminders(db),
    checkReceipts(db),
  ]);
  for (const outcome of [reminders, receipts]) {
    if (outcome.status === "rejected") {
      console.error("Sending reminders failed:", outcome.reason);
    }
  }
  const sent = reminders.status === "fulfilled" ? reminders.value : null;
  const ok = sent?.failed === 0 && receipts.status === "fulfilled";
  return NextResponse.json({ ok, ...sent }, { status: ok ? 200 : 500 });
}
