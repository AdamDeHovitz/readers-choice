import type { Metadata } from "next";
import { ContactLink, InfoPage } from "@/components/ui/info-page";

export const metadata: Metadata = {
  title: "Privacy policy",
  description:
    "What Readers' Choice stores, who sees it, and how to delete it.",
};

/**
 * Public (no sign-in), linked from the home and login pages. Google's OAuth
 * consent screen and the App Store both point here. Keep it true: when the
 * app starts storing or sharing something new, update this page with it.
 */
export default function PrivacyPage() {
  return (
    <InfoPage title="Privacy policy" updated="December 26, 2026">
      <section>
        <p>
          Readers&apos; Choice is a small app for running book clubs: planning
          meetings, nominating and voting on books, and ranking the year&apos;s
          reads. It has a website, readers-choice.dehovitz.com, and an iPhone
          app. This page explains what it stores about you, who can see it, and
          how to have it deleted. There are no ads, no analytics or tracking,
          and your information is never sold.
        </p>
      </section>

      <section>
        <h2>What we store</h2>
        <ul>
          <li>
            <strong>Your account:</strong> your name and email address. If you
            sign in with Google, also your Google account ID and profile
            picture. If you sign in with Apple, also your Apple user ID and a
            token that lets us end the link when you delete your account. If you
            sign in with a password, a one-way hash of it (never the password
            itself), and whether you&apos;ve confirmed your email address.
          </li>
          <li>
            <strong>Your club activity:</strong> the clubs you belong to and
            your role in them, the books you nominate and any notes you add, the
            themes you suggest and upvote, your votes and ballot rankings, and
            your year rankings. If you ask to join a club, also your request and
            any note you add to it.
          </li>
          <li>
            <strong>Settings you choose:</strong> the public libraries you pick
            for checking book availability, and the private link for subscribing
            to a club&apos;s calendar.
          </li>
          <li>
            <strong>Notifications:</strong> if you allow them in the mobile app,
            an address for sending them to your phone, your phone&apos;s time
            zone and when you last opened the app, until you sign out. Also
            which kinds you turned off, and which reminders we sent you.
          </li>
          <li>
            <strong>Sign-in sessions:</strong> on the web, a session cookie. In
            the mobile app, a sign-in token stored on your device, plus a record
            of the session (the device name, when it started and when it was
            last used) so it can be signed out.
          </li>
          <li>
            <strong>Apps you connect:</strong> if you let an AI app such as
            Claude use your account, the app&apos;s name, what you allowed it to
            do, and when it was connected and last used.
          </li>
          <li>
            <strong>Reports:</strong> if you report something, or someone
            reports you, what it said, the reason, and who was involved.{" "}
          </li>
          <li>
            <strong>Blocks:</strong> who you blocked. They aren&apos;t told.
          </li>

          <li>
            <strong>Abuse protection:</strong> to limit repeated attempts at
            things like signing in, signing up and joining clubs, short-lived
            counters keyed by a one-way hash of your IP address, email address
            or account ID.
          </li>
        </ul>
      </section>

      <section>
        <h2>Who can see it</h2>
        <ul>
          <li>
            <strong>Members of your clubs</strong> see your name, picture and
            email address, and your activity in that club: nominations, notes,
            themes, votes and rankings, as the club&apos;s pages show them. That
            includes the year in review, whose awards can show who nominated a
            book or how people voted. Admins see it first, and everyone in the
            club does once an admin publishes it.
          </li>
          <li>
            <strong>Admins of a club you ask to join</strong> see your name,
            picture and note.
          </li>
          <li>
            <strong>The people who run Readers&apos; Choice</strong> see
            reports, including who sent them and who wrote what was reported, so
            they can act on them. The person reported isn&apos;t told who it
            was.
          </li>
          <li>
            <strong>AI apps you connect</strong> can see what you can see in
            your clubs, including other members&apos; names and activity. They
            can make changes as you only if you allow it. What an app does with
            what it reads is up to the company that runs it. You can disconnect
            one at any time in Settings.
          </li>
          <li>
            <strong>Anyone</strong> can see a club&apos;s name, description and
            number of members, so people can find a club to join. Members&apos;
            names, pictures and email addresses are only shown to fellow
            members.
          </li>
          <li>
            <strong>Anyone with your calendar link</strong> can see that
            club&apos;s meeting schedule. You can reset the link at any time.
          </li>
        </ul>
      </section>

      <section>
        <h2>Services we use</h2>
        <p>
          These services process data on our behalf, or receive only what a
          lookup needs:
        </p>
        <ul>
          <li>
            <strong>Vercel</strong> hosts the app, and <strong>Supabase</strong>{" "}
            hosts its database. Your data is stored with them.
          </li>
          <li>
            <strong>Expo</strong> delivers updates to the iPhone app. When the
            app opens, it asks Expo for a newer version, sending the version it
            has, a random ID for that copy of the app and, if the app crashed,
            the error message. We don&apos;t send Expo your name, email address
            or club activity.
          </li>
          <li>
            <strong>Google</strong>, if you choose to sign in with Google. We
            receive your name, email address and profile picture from Google,
            and nothing else.
          </li>
          <li>
            <strong>Apple</strong>, if you choose to sign in with Apple. We
            receive the name you give and your email address, or a private relay
            address if you hide it. When you delete your account, we tell Apple
            to end the link.
          </li>
          <li>
            <strong>Resend</strong> sends our emails: a link to confirm your
            address when you sign up with a password, and a link to choose a new
            password if you ask for one. It receives your email address and the
            message.
          </li>
          <li>
            <strong>Expo</strong> and <strong>Apple</strong> deliver
            notifications, if you allow them. They receive your phone&apos;s
            address for notifications and what each one says, such as the
            club&apos;s name, the book, the meeting&apos;s date, or the name of
            someone asking to join.
          </li>
          <li>
            <strong>Open Library</strong> and <strong>Google Books</strong>{" "}
            receive book searches and titles to find books, covers and
            descriptions. <strong>OverDrive (Libby)</strong> receives a library
            and a book title to check availability. These lookups contain no
            information about you, and never your library card.
          </li>
        </ul>
      </section>

      <section>
        <h2>Cookies</h2>
        <p>
          The website uses a cookie only to keep you signed in. There are no
          advertising or tracking cookies.
        </p>
      </section>

      <section>
        <h2>Keeping and deleting your data</h2>
        <p>
          We keep your account and club activity while your account exists. You
          can delete your account at any time in Settings, on the website or in
          the app. That deletes your profile, memberships, votes, rankings,
          nomination notes, libraries, notification settings and connected apps
          right away. Books you nominated and themes you suggested stay in your
          clubs, without your name. If you were a club&apos;s only admin, the
          member who joined first becomes its admin; a club with no other
          members is deleted. Reports about you or your notes are deleted.
          Reports you sent, and reports about your themes and clubs, stay
          without your name. We keep reports after answering them, to spot
          repeat problems.
        </p>
        <p>
          If you can&apos;t sign in, email <ContactLink /> from the address you
          signed up with, and we&apos;ll delete your account within 30 days. You
          can leave a club at any time from its Members page, and we can delete
          a whole club on request. Abuse-protection counters hold only one-way
          hashes, never a readable IP or email address.
        </p>
      </section>

      <section>
        <h2>Children</h2>
        <p>
          Readers&apos; Choice isn&apos;t meant for children under 13, and we
          don&apos;t knowingly collect their information.
        </p>
      </section>

      <section>
        <h2>Changes and contact</h2>
        <p>
          If this policy changes, we&apos;ll update this page and its date.
          Questions or requests: <ContactLink />.
        </p>
      </section>
    </InfoPage>
  );
}
