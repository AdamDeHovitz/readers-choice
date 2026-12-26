import type { ClubMember } from "@readers-choice/contract/clubs";
import { Alert } from "@/components/alert";
import { ActionRow, RowGroup } from "@/components/row-group";
import { useReport } from "@/lib/report";
import { useBlock } from "./use-block";

/** What any member can do about another. */
export function ReportOrBlock({
  bookClubId,
  member: { id: userId, name },
  isBlocked,
  disabled,
}: {
  bookClubId: string;
  member: ClubMember;
  isBlocked: boolean;
  disabled: boolean;
}) {
  const report = useReport();
  const blocking = useBlock();
  return (
    <>
      {blocking.error && <Alert message={blocking.error.message} />}
      <RowGroup>
        <ActionRow
          label={`Report ${name}`}
          disabled={disabled}
          onPress={() =>
            void report({ kind: "person", bookClubId, userId }, name)
          }
        />
        <ActionRow
          label={`${isBlocked ? "Unblock" : "Block"} ${name}`}
          destructive={!isBlocked}
          disabled={disabled || blocking.pending}
          onPress={() => {
            if (isBlocked) blocking.unblock(userId);
            else void blocking.block(bookClubId, { id: userId, name });
          }}
        />
      </RowGroup>
    </>
  );
}
