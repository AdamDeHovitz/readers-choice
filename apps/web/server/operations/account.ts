import "server-only";
import * as contract from "@readers-choice/contract/account";
import { keys } from "@readers-choice/contract/keys";
import { getMyBookClubs } from "../clubs";
import { implement } from "../operation";
import * as users from "../users";

// Only ever the viewer's own account: the input names nobody.

export const deleteAccount = implement(
  contract.deleteAccount,
  "Failed to delete your account",
  async (ctx) => {
    const clubs = await getMyBookClubs(ctx.viewer);
    await users.deleteAccount(ctx.db, ctx.userId);
    // The clubs they were in changed for everyone still in them.
    ctx.invalidate(
      keys.myClubs(),
      keys.clubDirectory(),
      ...clubs.map((club) => keys.club(club.id))
    );
  }
);
