import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isMember } from "@/server/authz";
import { createAdminClient } from "@/server/db";
import { allowInviteLookup, getInviteDetails } from "@/server/invites";
import { getEmailStatus } from "@/server/email/verification";
import { getViewer } from "@/server/viewer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { VerifyEmailBanner } from "@/components/auth/verify-email-banner";
import { JoinBookClubButton } from "@/components/book-clubs/join-book-club-button";
import { appBanner } from "@/lib/app-banner";
import Link from "next/link";

interface JoinPageProps {
  params: Promise<{ code: string }>;
}

export async function generateMetadata({
  params,
}: JoinPageProps): Promise<Metadata> {
  const { code } = await params;
  return { itunes: appBanner(`/join/${code}`) };
}

export default async function JoinPage({ params }: JoinPageProps) {
  const [viewer, { code }] = await Promise.all([getViewer(), params]);
  const db = viewer?.db ?? createAdminClient();
  const allowed = await allowInviteLookup(db, await headers());
  const inviteDetails = allowed ? await getInviteDetails(db, code) : null;

  // If link is invalid, show error
  if (!inviteDetails) {
    return (
      <main className="pt-safe pb-safe flex min-h-dvh items-center justify-center px-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>
              <h1>{allowed ? "Invalid invite link" : "Too many attempts"}</h1>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground mb-4">
              {allowed
                ? "This invite link is invalid, expired, or has been deactivated."
                : "Too many invite links were opened from your network. Try again in 15 minutes."}
            </p>
            {viewer ? (
              <Link href="/dashboard" className="text-primary font-bold">
                Go to Dashboard →
              </Link>
            ) : (
              <Link href="/" className="text-primary font-bold">
                Go to Home →
              </Link>
            )}
          </CardContent>
        </Card>
      </main>
    );
  }

  // If not logged in, redirect to login with callback
  if (!viewer) {
    redirect(`/login?callbackUrl=/join/${encodeURIComponent(code)}`);
  }

  const [alreadyIn, emailStatus] = await Promise.all([
    isMember(viewer.db, inviteDetails.bookClubId, viewer.userId),
    getEmailStatus(viewer.db, viewer.userId),
  ]);
  if (alreadyIn) {
    // User is already a member, redirect to the book club
    redirect(`/book-clubs/${inviteDetails.bookClubId}`);
  }

  return (
    <main className="pt-safe pb-safe mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-10">
      <div className="bg-card border-border space-y-6 rounded-3xl border p-6 shadow-sm sm:p-8">
        <div className="space-y-2">
          <p className="text-primary text-sm font-bold tracking-widest uppercase">
            You&apos;re invited
          </p>
          <h1 className="font-display text-foreground text-3xl leading-tight">
            Join {inviteDetails.bookClubName}
          </h1>
          {inviteDetails.bookClubDescription && (
            <p className="text-muted-foreground">
              {inviteDetails.bookClubDescription}
            </p>
          )}
        </div>

        <p className="text-dark-700 text-sm">
          Become a member to nominate books, vote on what the club reads next,
          and rank your favorites.
        </p>

        {emailStatus && !emailStatus.isVerified && (
          <VerifyEmailBanner email={emailStatus.email} />
        )}
        <JoinBookClubButton
          code={code}
          bookClubName={inviteDetails.bookClubName}
        />

        <p className="text-muted-foreground text-center text-xs">
          Signed in as {viewer.name}.{" "}
          <Link href="/dashboard" className="text-primary font-bold">
            Not now
          </Link>
        </p>
      </div>
    </main>
  );
}
