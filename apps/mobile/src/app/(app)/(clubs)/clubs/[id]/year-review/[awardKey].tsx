import { useLocalSearchParams, useRouter } from "expo-router";
import { getYearReview } from "@readers-choice/contract/year-review";
import { useOperationQuery } from "@/api/queries";
import { Alert } from "@/components/alert";
import { FormScreen } from "@/components/form-screen";
import { QueryStatus } from "@/components/query-status";
import { EditAward } from "@/features/year-review/edit-award";

/** An admin's choices for one award, over the year in review. */
export default function EditAwardSheet() {
  const params = useLocalSearchParams<{
    id: string;
    awardKey: string;
    year: string;
  }>();
  const router = useRouter();
  const year = Number(params.year);
  const query = useOperationQuery(getYearReview, {
    bookClubId: params.id,
    year,
  });
  const award = query.data?.canEdit
    ? query.data.awards.find((a) => a.key === params.awardKey)
    : undefined;

  return (
    <FormScreen>
      <QueryStatus query={query} loading="Loading the award…" />
      {query.data && !award && <Alert message="You can't edit this award." />}
      {award && (
        <EditAward
          bookClubId={params.id}
          year={year}
          award={award}
          onSaved={() => router.back()}
        />
      )}
    </FormScreen>
  );
}
