import { z } from "zod";
import {
  JOIN_POLICIES,
  JOIN_REQUEST_MESSAGE_MAX,
} from "@readers-choice/core/join-policy";
import {
  CLUB_NOTIFICATIONS,
  type ClubNotificationGroup,
} from "@readers-choice/core/notifications";
import { keys } from "./keys";
import { defineContract } from "./operation";
import { rowId } from "./schemas";

const myClub = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  isAdmin: z.boolean(),
  joinedAt: z.string().nullable(),
});
export type MyClub = z.output<typeof myClub>;

export const listMyClubs = defineContract({
  name: "clubs.mine",
  kind: "query",
  description:
    "List the book clubs the user belongs to, most recently joined first, with each club's id and whether the user is an admin there.",
  input: z.object({}),
  output: z.object({ clubs: z.array(myClub) }),
  cacheKey: () => keys.myClubs(),
});

const browsableClub = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  joinPolicy: z.enum(JOIN_POLICIES),
  memberCount: z.number().int(),
  isMember: z.boolean(),
  /** The viewer has asked to join and is waiting on an admin. */
  hasPendingRequest: z.boolean(),
  /** An admin declined the viewer's request: when they may ask again. */
  canRequestAgainAt: z.string().nullable(),
});
export type BrowsableClub = z.output<typeof browsableClub>;

export const browseClubs = defineContract({
  name: "clubs.browse",
  kind: "query",
  description:
    "List the clubs anyone can find, newest first, plus the user's own: each club's id, who can join, its size, and whether the user is a member or has asked to join. Invite-only clubs the user isn't in are left out.",
  input: z.object({}),
  output: z.object({ clubs: z.array(browsableClub) }),
  cacheKey: () => keys.clubDirectory(),
});

const clubMember = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  avatarUrl: z.string().nullable(),
  isAdmin: z.boolean(),
  joinedAt: z.string().nullable(),
  /** The viewer blocked them. */
  isBlocked: z.boolean(),
});
export type ClubMember = z.output<typeof clubMember>;

const pendingJoinRequest = z.object({
  userId: z.string(),
  name: z.string(),
  avatarUrl: z.string().nullable(),
  /** The requester's note to the admins. */
  message: z.string().nullable(),
  /** The viewer blocked them, so their note is left out. */
  isBlocked: z.boolean(),
  requestedAt: z.string(),
});
export type PendingJoinRequest = z.output<typeof pendingJoinRequest>;

export const getClubMembers = defineContract({
  name: "clubs.members",
  kind: "query",
  description:
    "List a club's members, longest-standing first, with each one's user id, name, email and whether they're an admin. Members only. Admins also get the pending requests to join, who can join, whether the club has an invite link that works, and which notifications it sends.",
  input: z.object({ bookClubId: rowId }),
  output: z.object({
    club: z.object({ id: z.string(), name: z.string() }),
    members: z.array(clubMember),
    /** What only admins see and manage; null for everyone else. */
    admin: z
      .object({
        joinPolicy: z.enum(JOIN_POLICIES),
        /** Oldest first. */
        requests: z.array(pendingJoinRequest),
        /** Someone holding an old invite link could still join with it. */
        inviteActive: z.boolean(),
        /** Which notifications the club sends its members. */
        notifications: z.object({
          nominations: z.boolean(),
          voting: z.boolean(),
          meetings: z.boolean(),
        } satisfies Record<ClubNotificationGroup, z.ZodBoolean>),
      })
      .nullable(),
  }),
  cacheKey: ({ bookClubId }) => keys.clubMembers(bookClubId),
});
export type ClubMembers = z.output<typeof getClubMembers.output>;

export const createClub = defineContract({
  name: "clubs.create",
  kind: "mutation",
  description:
    "Create a new book club with the user as its admin. Returns the new club's id.",
  input: z.object({
    name: z.string().trim().min(1, "Book club name is required"),
    description: z
      .string()
      .trim()
      .nullish()
      .transform((text) => text || null),
  }),
  output: z.object({ bookClubId: rowId }),
});

export const setMemberAdmin = defineContract({
  name: "clubs.setMemberAdmin",
  kind: "mutation",
  description:
    "Make a club member an admin, or remove their admin role. Club admins only; the last admin can't be demoted.",
  input: z.object({ bookClubId: rowId, userId: rowId, isAdmin: z.boolean() }),
  output: z.void(),
});

export const removeMember = defineContract({
  name: "clubs.removeMember",
  kind: "mutation",
  description:
    "Remove a member from a club. Admins can remove anyone; anyone can remove themselves, which leaves the club. Admins can also set resetInvites to turn off the club's invite links, which would otherwise let the person rejoin.",
  input: z.object({
    bookClubId: rowId,
    userId: rowId,
    resetInvites: z.boolean().optional(),
  }),
  output: z.void(),
});

export const deleteClub = defineContract({
  name: "clubs.delete",
  kind: "mutation",
  description:
    "Permanently delete a club and everything in it. Site super admins only; confirmationName must be the club's exact name.",
  input: z.object({ bookClubId: rowId, confirmationName: z.string() }),
  output: z.void(),
});

export const setJoinPolicy = defineContract({
  name: "clubs.setJoinPolicy",
  kind: "mutation",
  description:
    "Set who can join a club: anyone, by request, or invite only. Club admins only. Opening a club admits everyone with a pending request.",
  input: z.object({ bookClubId: rowId, policy: z.enum(JOIN_POLICIES) }),
  output: z.void(),
});

export const setClubNotifications = defineContract({
  name: "clubs.setNotifications",
  kind: "mutation",
  description:
    "Turn one group of a club's notifications on or off for all its members: nominations, voting, or meeting reminders. Club admins only.",
  input: z.object({
    bookClubId: rowId,
    group: z.enum(CLUB_NOTIFICATIONS.map((each) => each.group)),
    enabled: z.boolean(),
  }),
  output: z.void(),
});

export const joinClub = defineContract({
  name: "clubs.join",
  kind: "mutation",
  description:
    "Join an open club, or ask to join a club that takes requests, with an optional note to the admins. Asking again while a request is pending replaces its note.",
  input: z.object({
    bookClubId: rowId,
    message: z
      .string()
      .trim()
      .max(
        JOIN_REQUEST_MESSAGE_MAX,
        `Keep your note under ${JOIN_REQUEST_MESSAGE_MAX} characters`
      )
      .nullish()
      .transform((text) => text || null),
  }),
  output: z.object({ status: z.enum(["joined", "requested"]) }),
});

export const cancelJoinRequest = defineContract({
  name: "clubs.cancelJoinRequest",
  kind: "mutation",
  description: "Withdraw the user's own pending request to join a club.",
  input: z.object({ bookClubId: rowId }),
  output: z.void(),
});

export const approveJoinRequest = defineContract({
  name: "clubs.approveJoinRequest",
  kind: "mutation",
  description: "Admit someone who asked to join a club. Club admins only.",
  input: z.object({ bookClubId: rowId, userId: rowId }),
  output: z.void(),
});

export const declineJoinRequest = defineContract({
  name: "clubs.declineJoinRequest",
  kind: "mutation",
  description:
    "Turn down a request to join a club. Club admins only. The requester isn't told, and can't ask again until a cooldown passes.",
  input: z.object({ bookClubId: rowId, userId: rowId }),
  output: z.void(),
});
