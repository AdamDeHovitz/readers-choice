import { useState } from "react";

/** When the last auto-save finished, for `SaveStatus`. */
export function useLastSaved() {
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  return { lastSaved, markSaved: () => setLastSaved(new Date()) };
}

/** "Saving…", then "Saved 7:42 PM", beside something that saves itself. */
export function SaveStatus({
  saving,
  lastSaved,
}: {
  saving: boolean;
  lastSaved: Date | null;
}) {
  if (saving) {
    return (
      <span className="text-dark-600 flex items-center gap-1 text-xs">
        <span className="bg-sage-500 inline-block size-1.5 animate-pulse rounded-full" />
        Saving…
      </span>
    );
  }
  if (!lastSaved) return null;
  const time = lastSaved.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
  return <span className="text-rust-700 text-xs">Saved {time}</span>;
}
