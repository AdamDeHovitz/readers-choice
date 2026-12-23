import { getClubMembers, setJoinPolicy } from "@readers-choice/contract/clubs";
import {
  JOIN_POLICIES,
  JOIN_POLICY_COPY,
  openAdmitsWaiting,
  type JoinPolicy,
} from "@readers-choice/core/join-policy";
import { useOperationMutation } from "@/api/queries";
import { Alert } from "@/components/alert";
import { RadioRows } from "@/components/radio-rows";

/** Admins choose who can join: a tap, saved straight away. */
export function JoinPolicySetting({
  bookClubId,
  joinPolicy,
  pendingRequests,
}: {
  bookClubId: string;
  joinPolicy: JoinPolicy;
  pendingRequests: number;
}) {
  const save = useOperationMutation(setJoinPolicy, {
    query: getClubMembers,
    queryInput: { bookClubId },
    update: (data, { policy }) => ({
      ...data,
      admin: data.admin && { ...data.admin, joinPolicy: policy },
    }),
    serial: true, // the last tap wins
  });
  const admits =
    joinPolicy === "open" ? null : openAdmitsWaiting(pendingRequests);

  return (
    <>
      {save.isError && <Alert message={save.error.message} />}
      <RadioRows
        label="Who can join"
        options={JOIN_POLICIES.map((policy) => {
          const { label, description } = JOIN_POLICY_COPY[policy];
          return {
            value: policy,
            label,
            description:
              policy === "open" && admits
                ? `${description} ${admits}`
                : description,
          };
        })}
        value={joinPolicy}
        onChange={(policy) => save.mutate({ bookClubId, policy })}
      />
    </>
  );
}
