"use client";

import { useState } from "react";
import { CheckIcon, CopyIcon } from "lucide-react";
import { Alert } from "./alert";
import { Button } from "./button";
import { Input } from "./input";
import { Label } from "./label";

/** A link to share, with a button that copies it. */
export function CopyLinkField({
  id,
  label,
  url,
}: {
  id: string;
  label: string;
  url: string;
}) {
  const [outcome, setOutcome] = useState<"copied" | "failed" | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setOutcome("copied");
      setTimeout(() => setOutcome(null), 2000);
    } catch {
      // The browser can refuse, e.g. when the page may not use the clipboard.
      setOutcome("failed");
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex h-4 items-baseline justify-between gap-2">
        <Label htmlFor={id}>{label}</Label>
        <span role="status" className="text-rust-700 text-xs">
          {outcome === "copied" && "Copied"}
        </span>
      </div>
      <div className="flex gap-2">
        <Input
          id={id}
          value={url}
          readOnly
          className="flex-1 font-mono text-sm"
        />
        <Button
          variant="outline"
          size="icon"
          onClick={() => void copy()}
          aria-label="Copy link"
        >
          {outcome === "copied" ? <CheckIcon /> : <CopyIcon />}
        </Button>
      </div>
      {outcome === "failed" && (
        <Alert variant="destructive">
          Couldn&apos;t copy the link. Select it and copy it yourself.
        </Alert>
      )}
    </div>
  );
}
