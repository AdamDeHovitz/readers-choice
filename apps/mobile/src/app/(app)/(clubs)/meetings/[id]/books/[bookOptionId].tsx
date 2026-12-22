import { useLocalSearchParams } from "expo-router";
import { Alert } from "@/components/alert";
import { FormScreen } from "@/components/form-screen";
import { QueryStatus } from "@/components/query-status";
import { NominationDetails } from "@/features/meetings/nomination-details";
import { useMeeting } from "@/features/meetings/use-meeting";

/** A nominated book, over the meeting it's nominated for. */
export default function NominatedBook() {
  const { bookOptionId } = useLocalSearchParams<{ bookOptionId: string }>();
  const query = useMeeting();
  const nomination = query.data?.nominations.find((n) => n.id === bookOptionId);
  return (
    <FormScreen>
      <QueryStatus query={query} loading="Loading the book…" />
      {query.data && !nomination && (
        <Alert message="This book isn't nominated anymore." />
      )}
      {query.data && nomination && (
        <NominationDetails meeting={query.data} nomination={nomination} />
      )}
    </FormScreen>
  );
}
