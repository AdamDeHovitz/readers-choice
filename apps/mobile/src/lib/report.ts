import { Alert } from "react-native";
import { report, type ReportTarget } from "@readers-choice/contract/moderation";
import {
  REPORT_REASONS,
  REPORT_THANKS,
  type ReportReason,
} from "@readers-choice/core/moderation";
import { useOperationMutation } from "@/api/queries";

function askReason(what: string): Promise<ReportReason | null> {
  return new Promise((resolve) => {
    Alert.alert(`Report ${what}`, "What's wrong with it?", [
      ...REPORT_REASONS.map(({ value, label }) => ({
        text: label,
        onPress: () => resolve(value),
      })),
      { text: "Cancel", style: "cancel", onPress: () => resolve(null) },
    ]);
  });
}

/** What they'd like to add ("" for nothing), or null to call it off. */
function askDetails(): Promise<string | null> {
  return new Promise((resolve) => {
    Alert.prompt("Anything else we should know?", "You can leave this empty.", [
      { text: "Cancel", style: "cancel", onPress: () => resolve(null) },
      { text: "Send report", onPress: (text) => resolve(asText(text)) },
    ]);
  });
}

/** A prompt with one field gives its text; the types allow for a login too. */
const asText = (value: unknown) => (typeof value === "string" ? value : "");

/**
 * Ask why, then report it. Says how it went in an alert, so any screen can
 * offer it without room for a message. `what` is for the title: "this theme",
 * a person's name.
 */
export function useReport() {
  const send = useOperationMutation(report);
  return async (target: ReportTarget, what: string) => {
    const reason = await askReason(what);
    if (!reason) return;
    const details = await askDetails();
    if (details === null) return;
    send.mutate(
      { target, reason, details },
      {
        onSuccess: () => Alert.alert("Report sent", REPORT_THANKS),
        onError: (error) =>
          Alert.alert("Couldn't send your report", error.message),
      }
    );
  };
}
