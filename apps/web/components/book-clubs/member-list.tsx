"use client";

import { setMemberAdmin, removeMember } from "@/app/actions/book-clubs";
import { useState } from "react";
import { useAction } from "@/hooks/use-action";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import Image from "next/image";
import type { ClubMember } from "@readers-choice/contract/clubs";
import { BlockButton } from "@/components/moderation/block-button";
import { ReportDialog } from "@/components/moderation/report-dialog";
import { RemoveMemberDialog } from "./remove-member-dialog";

interface MemberListProps {
  members: ClubMember[];
  currentUserId: string;
  currentUserIsAdmin: boolean;
  /** Whether the club has an invite link that works (known to admins only). */
  inviteActive: boolean;
  bookClubId: string;
}

export function MemberList({
  members,
  currentUserId,
  currentUserIsAdmin,
  inviteActive,
  bookClubId,
}: MemberListProps) {
  const router = useRouter();
  const [actioningMemberId, setActioningMemberId] = useState<string | null>(
    null
  );
  const toggleAdmin = useAction(setMemberAdmin);
  const leave = useAction(removeMember, { refresh: false });
  const busy = toggleAdmin.pending || leave.pending;
  const error = toggleAdmin.error ?? leave.error;

  async function handleToggleAdmin(member: ClubMember) {
    setActioningMemberId(member.id);
    leave.reset();
    await toggleAdmin.run({
      bookClubId,
      userId: member.id,
      isAdmin: !member.isAdmin,
    });
  }

  async function handleLeave() {
    if (!confirm("Are you sure you want to leave this book club?")) return;

    setActioningMemberId(currentUserId);
    toggleAdmin.reset();
    const result = await leave.run({ bookClubId, userId: currentUserId });
    if (result.success) router.push("/dashboard");
  }

  return (
    <div className="space-y-3">
      {error && <Alert variant="destructive">{error}</Alert>}
      <ul className="bg-card border-border divide-border divide-y overflow-hidden rounded-2xl border shadow-xs">
        {members.map((member) => {
          const isSelf = member.id === currentUserId;
          const isActioning = busy && actioningMemberId === member.id;

          return (
            <li key={member.id} className="flex items-start gap-3 p-3 sm:p-4">
              <div className="flex-shrink-0">
                {member.avatarUrl ? (
                  <Image
                    src={member.avatarUrl}
                    alt={member.name}
                    width={40}
                    height={40}
                    className="h-10 w-10 rounded-full"
                  />
                ) : (
                  <div className="bg-sage-200 text-muted-foreground font-inria flex h-10 w-10 items-center justify-center rounded-full font-medium">
                    {member.name.charAt(0).toUpperCase()}
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="font-inria text-foreground truncate font-bold">
                    {member.name}
                    {isSelf && (
                      <span className="text-subtle-foreground font-normal">
                        {" "}
                        (You)
                      </span>
                    )}
                  </p>
                  {member.isAdmin && <Badge>Admin</Badge>}
                  {member.isBlocked && <Badge variant="outline">Blocked</Badge>}
                </div>
                <p className="text-subtle-foreground truncate text-xs">
                  {member.email}
                </p>

                {currentUserIsAdmin && (
                  <div className="mt-1 -ml-2 flex flex-wrap gap-x-1">
                    <div className="flex gap-x-1">
                      <button
                        onClick={() => handleToggleAdmin(member)}
                        disabled={isActioning}
                        className="text-muted-foreground hover:bg-muted hover:text-foreground h-9 rounded-lg px-2 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {member.isAdmin ? "Remove admin" : "Make admin"}
                      </button>
                      {isSelf ? (
                        <button
                          onClick={handleLeave}
                          disabled={isActioning}
                          className="text-destructive hover:bg-destructive/10 h-9 rounded-lg px-2 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Leave club
                        </button>
                      ) : (
                        <RemoveMemberDialog
                          bookClubId={bookClubId}
                          member={member}
                          inviteActive={inviteActive}
                        />
                      )}
                    </div>
                    {!isSelf && (
                      <PersonControls bookClubId={bookClubId} person={member} />
                    )}
                  </div>
                )}

                {!currentUserIsAdmin && !isSelf && (
                  <div className="mt-1 -ml-2 flex flex-wrap gap-x-1">
                    <PersonControls bookClubId={bookClubId} person={member} />
                  </div>
                )}

                {!currentUserIsAdmin && isSelf && (
                  <div className="mt-1 -ml-2">
                    <button
                      onClick={handleLeave}
                      disabled={isActioning}
                      className="text-destructive hover:bg-destructive/10 h-9 rounded-lg px-2 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Leave club
                    </button>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function PersonControls({
  bookClubId,
  person,
}: {
  bookClubId: string;
  person: ClubMember;
}) {
  return (
    <div className="flex flex-wrap gap-x-1">
      <ReportDialog
        target={{ kind: "person", bookClubId, userId: person.id }}
        what={person.name}
      />
      <BlockButton
        bookClubId={bookClubId}
        person={person}
        isBlocked={person.isBlocked}
      />
    </div>
  );
}
