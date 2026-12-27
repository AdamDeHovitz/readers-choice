import "server-only";
import type { Email } from "./send";

/**
 * What we email people. Never put text a user typed in here, their name
 * included: anyone can sign up with someone else's address, and would be
 * writing to them as us.
 */

interface Message {
  subject: string;
  intro: string;
  button: string;
  link: string;
  outro: string;
}

function compose(to: string, message: Message): Email {
  const { subject, intro, button, link, outro } = message;
  return {
    to,
    subject,
    text: `${intro}\n\n${link}\n\n${outro}\n`,
    html: `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#efecde;color:#1d1a05;font-family:Georgia,serif;font-size:16px;line-height:1.5">
    <div style="max-width:480px;margin:0 auto;padding:24px;background:#fdfcf7;border-radius:16px">
      <p style="margin:0 0 16px;font-size:22px">Readers&#39; Choice</p>
      <p style="margin:0 0 24px">${escapeHtml(intro)}</p>
      <p style="margin:0 0 24px"><a href="${escapeHtml(link)}" style="display:inline-block;padding:12px 20px;background:#994636;color:#fdfcf7;border-radius:12px;font-weight:bold;text-decoration:none">${escapeHtml(button)}</a></p>
      <p style="margin:0;font-size:14px">${escapeHtml(outro)}</p>
    </div>
  </body>
</html>`,
  };
}

const escapeHtml = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

export function verificationEmail(to: string, link: string): Email {
  return compose(to, {
    subject: "Confirm your email for Readers' Choice",
    intro: "Confirm this is your email address to join or start a book club.",
    button: "Confirm email",
    link,
    outro:
      "The link works for 3 days. If you didn't sign up for Readers' Choice, ignore this email.",
  });
}

export function passwordResetEmail(to: string, link: string): Email {
  return compose(to, {
    subject: "Reset your Readers' Choice password",
    intro: "Choose a new password for your account.",
    button: "Choose a password",
    link,
    outro:
      "The link works once, for an hour. If you didn't ask for it, ignore this email: your password hasn't changed.",
  });
}
