import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { enterDemo } from "@/app/actions/demo";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import { demoCatalog } from "@/server/demo/catalog";
import { isDemoVisitor } from "@/server/demo/guard";
import { DEMO_CLUB_ID } from "@/server/demo/ids";
import { getViewer } from "@/server/viewer";

export const metadata: Metadata = {
  title: "Demo",
  description:
    "Look around a sample book club: meetings, nominations, votes and rankings.",
};

/**
 * Public. The link to share with people who want to see the app: one tap
 * signs them in as the shared demo account (server/demo/).
 */
export default async function DemoPage({
  searchParams,
}: {
  searchParams: Promise<{ unavailable?: string }>;
}) {
  const [viewer, { unavailable }] = await Promise.all([
    getViewer(),
    searchParams,
  ]);
  if (isDemoVisitor(viewer?.userId)) redirect(`/book-clubs/${DEMO_CLUB_ID}`);

  return (
    <main className="pt-safe pb-safe mx-auto flex min-h-dvh max-w-md flex-col px-6">
      <div className="flex flex-1 flex-col justify-center py-12">
        <Link href="/" className="text-primary text-sm font-bold">
          Readers&apos; Choice
        </Link>
        <h1 className="font-display text-foreground mt-3 text-4xl leading-tight">
          Look around a book club
        </h1>
        <p className="text-muted-foreground mt-4 text-lg">
          {demoCatalog.club.name} is a sample club with a year of meetings. See
          what&apos;s up for nominations, the ballot that&apos;s open now, past
          results, and everyone&apos;s favorite books of the year.
        </p>
        <p className="text-muted-foreground mt-3">
          The members are made up, and nothing you change is saved.
        </p>
      </div>

      <div className="space-y-3 pb-8">
        {unavailable && (
          <Alert variant="destructive">
            <AlertDescription>
              The demo isn&apos;t available right now. Try again in a few
              minutes.
            </AlertDescription>
          </Alert>
        )}
        {viewer && (
          <p className="text-muted-foreground text-center text-sm">
            You&apos;re signed in as {viewer.name}. Opening the demo signs you
            out.
          </p>
        )}
        <form action={enterDemo}>
          <SubmitButton size="lg" className="w-full" pendingText="Opening…">
            Open the demo club
          </SubmitButton>
        </form>
        <Button asChild size="lg" variant="ghost" className="w-full">
          <Link href={viewer ? "/dashboard" : "/login"}>
            {viewer ? "Back to my clubs" : "Sign in instead"}
          </Link>
        </Button>
      </div>
    </main>
  );
}
