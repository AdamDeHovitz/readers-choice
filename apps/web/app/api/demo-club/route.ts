import { NextResponse } from "next/server";
import { createAdminClient } from "@/server/db";
import { refreshDemoClub } from "@/server/demo/refresh";

// Rebuilds the demo club (/demo) for today. A daily Vercel Cron calls it
// (vercel.json); locally, `npm run demo:refresh` does.
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  // Vercel sends `Authorization: Bearer $CRON_SECRET`. Unlike keep-alive,
  // this writes, so it never runs without a secret.
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  try {
    await refreshDemoClub(createAdminClient());
  } catch (error) {
    console.error("Demo club refresh failed", error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
