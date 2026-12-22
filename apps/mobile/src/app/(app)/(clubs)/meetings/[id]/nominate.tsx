import { useRouter } from "expo-router";
import { FormScreen } from "@/components/form-screen";
import { QueryStatus } from "@/components/query-status";
import { NominateForm } from "@/features/meetings/nominate-form";
import { useMeeting } from "@/features/meetings/use-meeting";

/** Nominate a book for a meeting, while nominations are open. */
export default function Nominate() {
  const router = useRouter();
  const query = useMeeting();
  return (
    <FormScreen>
      <QueryStatus query={query} loading="Loading the meeting…" />
      {query.data && (
        <NominateForm meeting={query.data} onDone={() => router.back()} />
      )}
    </FormScreen>
  );
}
