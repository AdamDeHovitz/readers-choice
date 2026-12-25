"use client";

import { useState } from "react";
import { sanitizeDescription } from "@readers-choice/core/sanitize-description";
import { cn } from "@/lib/utils";

/** About two lines, which is all that shows until it's expanded. */
const LONG_DESCRIPTION_LENGTH = 150;

/** A book's description, cut to two lines with a way to read the rest. */
export function BookDescription({ html }: { html: string }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="mb-3">
      <div
        className={cn("text-dark-600 text-sm", !expanded && "line-clamp-2")}
        dangerouslySetInnerHTML={{ __html: sanitizeDescription(html) }}
      />
      {html.length > LONG_DESCRIPTION_LENGTH && (
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded}
          className="text-primary mt-1 -mb-2 py-2 text-sm font-bold"
        >
          {expanded ? "Show less" : "Show more"}
        </button>
      )}
    </div>
  );
}
