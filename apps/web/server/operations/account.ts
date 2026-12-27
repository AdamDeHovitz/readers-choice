import "server-only";
import * as contract from "@readers-choice/contract/account";
import { keys } from "@readers-choice/contract/keys";
import { UserError } from "@readers-choice/core/user-error";
import { appleTokens, revokeAppleTokens } from "../apple/accounts";
import { getMyBookClubs } from "../clubs";
import { getEmailStatus, resendVerificationEmail } from "../email/verification";
import { implement } from "../operation";
import * as users from "../users";

// Only ever the viewer's own account: the input names nobody.

export const deleteAccount = implement(
  contract.deleteAccount,
  "Failed to delete your account",
  async (ctx) => {
    const [clubs, tokens] = await Promise.all([
      getMyBookClubs(ctx.viewer),
      appleTokens(ctx.db, ctx.userId),
    ]);
    await users.deleteAccount(ctx.db, ctx.userId);
    await revokeAppleTokens(tokens);
    // The clubs they were in changed for everyone still in them.
    ctx.invalidate(
      keys.myClubs(),
      keys.clubDirectory(),
      ...clubs.map((club) => keys.club(club.id))
    );
  }
);

export const emailStatus = implement(
  contract.emailStatus,
  "Failed to check your email address",
  async (ctx) => {
    const status = await getEmailStatus(ctx.db, ctx.userId);
    if (!status) throw new UserError("That account is gone");
    return status;
  }
);

export const resendVerification = implement(
  contract.resendVerification,
  "Couldn't send the email. Please try again.",
  async (ctx) => {
    await resendVerificationEmail(ctx.db, ctx.userId);
    // They may have verified it since the page loaded.
    ctx.invalidate(keys.emailStatus());
  }
);
