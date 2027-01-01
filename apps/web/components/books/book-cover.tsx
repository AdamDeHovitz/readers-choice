import Image from "next/image";
import { BookOpenIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** "fill" takes its parent's size, for layouts that scale (presenting). */
type BookCoverSize = "xs" | "thumb" | "sm" | "md" | "lg" | "fill";

interface BookCoverSizeConfig {
  width: number;
  height: number;
  frame: string;
  shadow: string;
  /** Title text on the placeholder cover; null when too small to read. */
  title: string | null;
}

const SIZE_CONFIG: Record<BookCoverSize, BookCoverSizeConfig> = {
  xs: {
    width: 32,
    height: 48,
    frame: "h-12 w-8 rounded",
    shadow: "shadow-sm",
    title: null,
  },
  thumb: {
    width: 48,
    height: 72,
    frame: "h-18 w-12 rounded",
    shadow: "shadow-sm",
    title: null,
  },
  sm: {
    width: 64,
    height: 96,
    frame: "h-24 w-16 rounded p-1.5",
    shadow: "shadow-sm",
    title: "text-[10px] line-clamp-4",
  },
  md: {
    width: 80,
    height: 120,
    frame: "h-30 w-20 rounded p-2.5",
    shadow: "shadow-md",
    title: "text-xs line-clamp-5",
  },
  lg: {
    width: 160,
    height: 240,
    frame: "h-60 w-40 rounded-lg p-4",
    shadow: "shadow-md",
    title: "text-xl line-clamp-5",
  },
  fill: {
    width: 320,
    height: 480,
    frame: "size-full rounded-[0.2em] p-[0.5em]",
    shadow: "shadow-lg",
    title: "text-[0.8em] line-clamp-5",
  },
};

interface BookCoverProps {
  coverUrl: string | null | undefined;
  title: string;
  size: BookCoverSize;
}

/**
 * Book cover image. Without one, every size shows the same rust "cloth"
 * cover: the title where it fits, a book glyph at `xs` and `thumb`.
 */
export function BookCover({ coverUrl, title, size }: BookCoverProps) {
  const config = SIZE_CONFIG[size];

  if (coverUrl) {
    return (
      <Image
        src={coverUrl}
        alt={title}
        width={config.width}
        height={config.height}
        // Tinted, so a cover that's still loading holds its place.
        className={cn(
          config.frame,
          "bg-muted shrink-0 object-cover p-0",
          config.shadow
        )}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label={title}
      className={cn(
        config.frame,
        config.shadow,
        "from-rust-600 to-rust-800 text-cream-50 flex shrink-0 flex-col overflow-hidden bg-gradient-to-br",
        config.title ? "justify-between" : "items-center justify-center"
      )}
    >
      {config.title ? (
        <>
          <span
            aria-hidden
            className={cn("font-display leading-tight", config.title)}
          >
            {title}
          </span>
          <span aria-hidden className="bg-cream-50/40 h-px w-1/2" />
        </>
      ) : (
        <BookOpenIcon className="size-4 opacity-80" aria-hidden />
      )}
    </div>
  );
}
