import { LocalDate } from "@/components/ui/local-date";

/** The date and theme chosen in a dialog's first step, shown in its second. */
export function MeetingSummary({
  meetingDate,
  themeName,
}: {
  /** A date-time input's value, in the reader's time zone. */
  meetingDate: string;
  themeName: string;
}) {
  return (
    <div className="bg-cream-100 border-border rounded-lg border p-3">
      <p className="text-dark-600 text-sm">
        <span className="font-inria font-medium">Date:</span>{" "}
        <LocalDate iso={meetingDate} format="fullDate" />
      </p>
      {themeName && (
        <p className="text-dark-600 mt-1 text-sm">
          <span className="font-inria font-medium">Theme:</span> {themeName}
        </p>
      )}
    </div>
  );
}
