import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isMember } from "@/server/authz";
import { createAdminClient } from "@/server/db";
import { allowInviteLookup, getInviteDetails } from "@/server/invites";
import { getEmailStatus } from "@/server/email/verification";
import { getViewer } from "@/server/viewer";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { VerifyEmailBanner } from "@/components/auth/verify-email-banner";
import { JoinBookClubButton } from "@/components/book-clubs/join-book-club-button";
import { appBanner } from "@/lib/app-banner";
import Link from "next/link";
import { LinkIcon } from "lucide-react";

interface JoinPageProps {
  params: Promise<{ code: string }>;
}

export async function generateMetadata({
  params,
}: JoinPageProps): Promise<Metadata> {
  const { code } = await params;
  return { title: "Book club invite", itunes: appBanner(`/join/${code}`) };
}

export default async function JoinPage({ params }: JoinPageProps) {
  const [viewer, { code }] = await Promise.all([getViewer(), params]);
  const db = viewer?.db ?? createAdminClient();
  const allowed = await allowInviteLookup(db, await headers());
  const inviteDetails = allowed ? await getInviteDetails(db, code) : null;

  // If link is invalid, show error
  if (!inviteDetails) {
    return (
      <main className="pt-safe pb-safe flex min-h-dvh items-center justify-center p-4">
        <EmptyState
          className="bg-card w-full max-w-md"
          heading="h1"
          icon={<LinkIcon />}
          title={allowed ? "This invite doesn't work" : "Too many attempts"}
          description={
            allowed
              ? "The link may be incomplete, or the club turned it off. Ask whoever sent it for a new one."
              : "Too many invite links were opened from your network. Try again in 15 minutes."
          }
          action={
            <Button asChild>
              <Link href={viewer ? "/dashboard" : "/"}>
                {viewer ? "My clubs" : "Home"}
              </Link>
            </Button>
          }
        />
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
