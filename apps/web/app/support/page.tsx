import type { Metadata } from "next";
import Link from "next/link";
import { ContactLink, InfoPage } from "@/components/ui/info-page";

export const metadata: Metadata = {
  title: "Help",
  description: "How to get help with Readers' Choice.",
};

/** Public. The App Store listing's support link points here. */
export default function SupportPage() {
  return (
    <InfoPage title="Help">
      <section>
        <p>
          Email <ContactLink /> with a question, a problem or an idea. It helps
          to say whether you use the website or the iPhone app.
        </p>
      </section>

      <section>
        <h2>I can&apos;t sign in</h2>
        <p>
          Use the same way you signed up: Apple, Google, or email and password.
          If you hid your email from Apple, signing in with Google makes a
          separate account.
        </p>
        <p>
          If you forgot your password,{" "}
          <Link className="text-primary underline" href="/forgot-password">
            choose a new one
          </Link>
          . If you signed up with Google or Apple, that adds a password to your
          account.
        </p>
        <p>
          If you signed up with a password, open the link we emailed you before
          you join or start a club. Sign in on the website to get a new link.
        </p>
      </section>

      <section>
        <h2>How do I join a club?</h2>
        <p>
          Open the invite link a member sent you, or find a club under Browse.
          Some clubs ask an admin to approve you first.
        </p>
      </section>

      <section>
        <h2>Someone is behaving badly</h2>
        <p>
          Use the Report button next to what they wrote, or next to their name
          on the club&apos;s Members page. See the{" "}
          <Link className="text-primary underline" href="/rules">
            community rules
          </Link>
          . You can also block them there, so you stop seeing their notes and
          theme ideas. Unblock them in Settings. If you&apos;re a club admin,
          you can remove them from the club.
        </p>
      </section>

      <section>
        <h2>How do I delete my account?</h2>
        <p>
          Open Settings, on the website or in the app, and choose Delete
          account. The{" "}
          <Link className="text-primary underline" href="/privacy">
            privacy policy
          </Link>{" "}
          says what happens to your data.
        </p>
      </section>
    </InfoPage>
  );
}
