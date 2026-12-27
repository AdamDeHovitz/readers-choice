import { Suspense } from "react";
import { VerifyEmailBanner } from "@/components/auth/verify-email-banner";
import { AppShell } from "@/components/shell/app-shell";
import { isDemoVisitor } from "@/server/demo/guard";
import { executeOperation } from "@/server/operation";
import { emailStatus } from "@/server/operations/account";
import { getViewer, type Viewer } from "@/server/viewer";

/** Shell for pages outside any club: My clubs, Browse, Settings. */
export default async function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const viewer = await getViewer();
  return (
    <AppShell
      title="Readers' Choice"
      userName={viewer?.name ?? null}
      isDemo={isDemoVisitor(viewer?.userId)}
      section={{ kind: "app" }}
    >
      {viewer && (
        <Suspense>
          <EmailNotice viewer={viewer} />
        </Suspense>
      )}
      {children}
    </AppShell>
  );
}

async function EmailNotice({ viewer }: { viewer: Viewer }) {
  // Not worth failing the page over, so an error shows nothing.
  const { result } = await executeOperation(emailStatus, viewer, {});
  if (!result.success || result.data.isVerified) return null;
  return <VerifyEmailBanner email={result.data.email} />;
}
