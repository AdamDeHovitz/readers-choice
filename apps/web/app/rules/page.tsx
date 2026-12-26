import type { Metadata } from "next";
import { ContactLink, InfoPage } from "@/components/ui/info-page";

export const metadata: Metadata = {
  title: "Community rules",
  description:
    "What isn't allowed on Readers' Choice, and what we do about it.",
};

/** Public. People agree to these by signing in, as the App Store requires. */
export default function RulesPage() {
  return (
    <InfoPage title="Community rules" updated="December 26, 2026">
      <section>
        <p>
          Readers&apos; Choice is for people who like reading together. You
          agree to these rules by using it. We don&apos;t tolerate objectionable
          content or abusive people.
        </p>
      </section>

      <section>
        <h2>What isn&apos;t allowed</h2>
        <ul>
          <li>Harassing, threatening or bullying anyone.</li>
          <li>
            Hatred toward people for who they are, such as their race, religion,
            disability, gender or sexuality.
          </li>
          <li>
            Sexually explicit content, and anything that sexualizes children.
          </li>
          <li>Sharing someone&apos;s private information.</li>
          <li>Spam, scams, or pretending to be someone else.</li>
          <li>Anything illegal.</li>
        </ul>
        <p>
          Books can be about any of this. Discussing a hard book is fine;
          treating people badly isn&apos;t.
        </p>
      </section>

      <section>
        <h2>What we do about it</h2>
        <p>
          We turn away many slurs and obscene language before they&apos;re
          posted. We can remove anything that breaks these rules, and suspend
          the account that posted it, which takes it out of its clubs and stops
          it joining others.
        </p>
        <p>
          You can block someone on a club&apos;s Members page, so you stop
          seeing their notes and theme ideas. Club admins can remove people from
          their club, and you can leave a club at any time.
        </p>
      </section>

      <section>
        <h2>Tell us</h2>
        <p>
          If you see something that breaks these rules, use the Report button
          next to it. If there isn&apos;t one, email <ContactLink />. We read
          every report, and we don&apos;t tell the person who reported them.
        </p>
      </section>
    </InfoPage>
  );
}
