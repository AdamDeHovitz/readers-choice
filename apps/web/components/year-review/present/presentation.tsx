"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Maximize2Icon, Minimize2Icon, XIcon } from "lucide-react";
import type { YearReviewEntry } from "@readers-choice/contract/year-review";
import { BookCover } from "@/components/books/book-cover";
import { cn } from "@/lib/utils";
import type { PresentStep, ReadyAward } from "./steps";

// Arrows, Space and Enter, a clicker's Page Down/Up, the numpad's 6 and 4.
const NEXT_KEYS = new Set([
  "ArrowRight",
  "ArrowDown",
  " ",
  "Enter",
  "PageDown",
  "6",
]);
const BACK_KEYS = new Set(["ArrowLeft", "ArrowUp", "Backspace", "PageUp", "4"]);

/**
 * The step lives in the URL hash (#1 is the first), so a refresh picks up
 * where it was. Moving replaces the entry, so Back leaves the slideshow.
 */
function subscribeToHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}
const hashStep = () => Number(window.location.hash.slice(1)) - 1;

/** A step number from the hash, kept to the steps there are. */
function clampStep(raw: number, last: number) {
  return Number.isInteger(raw) ? Math.min(Math.max(raw, 0), last) : 0;
}

const noSubscription = () => () => {};

function subscribeToFullscreen(onChange: () => void) {
  document.addEventListener("fullscreenchange", onChange);
  return () => document.removeEventListener("fullscreenchange", onChange);
}

/**
 * A full-screen slideshow, driven by keyboard, clicker or taps: the right
 * two thirds of the screen go forward, the left third back.
 */
export function Presentation({
  steps,
  exitHref,
}: {
  steps: PresentStep[];
  exitHref: string;
}) {
  const router = useRouter();
  const last = steps.length - 1;
  const index = clampStep(
    useSyncExternalStore(subscribeToHash, hashStep, () => 0),
    last
  );
  const step = steps[index];

  const fullscreen = useSyncExternalStore(
    subscribeToFullscreen,
    () => document.fullscreenElement !== null,
    () => false
  );
  // iPhones can't go full screen; there the button stays hidden.
  const canFullscreen = useSyncExternalStore(
    noSubscription,
    () => document.fullscreenEnabled,
    () => false
  );

  const goTo = useCallback(
    (next: number) => window.location.replace(`#${clampStep(next, last) + 1}`),
    [last]
  );
  // From the hash, not the last render: a clicker's quick double press
  // moves two steps, not one.
  const move = useCallback(
    (by: number) => goTo(clampStep(hashStep(), last) + by),
    [goTo, last]
  );
  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.();
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      // Space and Enter on the toolbar's buttons press those buttons.
      const onControl =
        event.target instanceof Element && event.target.closest("a, button");
      if (onControl && (event.key === " " || event.key === "Enter")) return;

      if (NEXT_KEYS.has(event.key)) move(1);
      else if (BACK_KEYS.has(event.key)) move(-1);
      else if (event.key === "Home") goTo(0);
      else if (event.key === "End") goTo(last);
      else if (event.key === "f") toggleFullscreen();
      // In full screen, the browser takes Escape to leave it.
      else if (event.key === "Escape" && !document.fullscreenElement)
        router.push(exitHref);
      else return;
      event.preventDefault();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [last, goTo, move, toggleFullscreen, router, exitHref]);

  function onClick(event: React.MouseEvent<HTMLDivElement>) {
    if (event.target instanceof Element && event.target.closest("a, button"))
      return;
    move(event.clientX < window.innerWidth / 3 ? -1 : 1);
  }

  return (
    <div
      className="bg-rust-600 text-cream-50 fixed inset-0 overflow-hidden select-none"
      onClick={onClick}
    >
      <div className="pt-safe absolute top-0 right-0 z-10 flex gap-1 p-3 opacity-40 transition-opacity focus-within:opacity-100 hover:opacity-100">
        {canFullscreen && (
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={fullscreen ? "Exit full screen" : "Full screen"}
            className="hover:bg-rust-700 flex size-11 items-center justify-center rounded-xl"
          >
            {fullscreen ? (
              <Minimize2Icon className="size-5" aria-hidden />
            ) : (
              <Maximize2Icon className="size-5" aria-hidden />
            )}
          </button>
        )}
        <Link
          href={exitHref}
          aria-label="Stop presenting"
          className="hover:bg-rust-700 flex size-11 items-center justify-center rounded-xl"
        >
          <XIcon className="size-5" aria-hidden />
        </Link>
      </div>

      <main
        key={step.slide}
        aria-live="polite"
        className={cn(
          "animate-fade-in flex h-full flex-col items-center justify-center-safe overflow-y-auto px-[5vw] py-[6vh] text-center",
          SCALE
        )}
      >
        <FitToScreen slide={step.slide}>
          <Slide step={step} exitHref={exitHref} />
        </FitToScreen>
      </main>

      <div
        className="pb-safe absolute inset-x-0 bottom-0"
        role="progressbar"
        aria-label="Progress"
        aria-valuemin={1}
        aria-valuemax={steps.length}
        aria-valuenow={index + 1}
      >
        <div className="bg-rust-700 h-1.5">
          <div
            className="bg-cream-50 h-full transition-[width] duration-200"
            style={{ width: `${(index / Math.max(last, 1)) * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
}

/**
 * Every size on a slide is in em of this one, set by the screen, so a slide
 * fills a TV at 720p or 4K the same way (and stays readable on a phone).
 */
const SCALE = "text-[clamp(14px,min(2.3vw,4vh),72px)]";
/** Small text, never smaller than a phone can read. */
const EYEBROW =
  "text-rust-100 text-[max(0.75em,13px)] font-bold tracking-[0.15em] uppercase";
const SECTION_OF = {
  club: "Year in review",
  member: "Members",
  book: "Books",
} as const;

function Slide({ step, exitHref }: { step: PresentStep; exitHref: string }) {
  switch (step.kind) {
    case "title":
      return (
        <>
          <p className={EYEBROW}>Year in review</p>
          <h1 className="font-display mt-[0.1em] text-[7em] leading-none">
            {step.year}
          </h1>
          <p className="text-rust-100 mt-[2em] text-[max(0.7em,13px)]">
            Press → or tap to begin
          </p>
        </>
      );
    case "numbers":
      return <NumbersSlide award={step.award} shown={step.shown} />;
    case "section":
      return (
        <>
          <p className={EYEBROW}>The awards</p>
          <h1 className="font-display mt-[0.1em] text-[4.5em] leading-none">
            {step.title}
          </h1>
          <p className="text-rust-100 mt-[0.8em] text-[1.3em]">
            {step.description}
          </p>
        </>
      );
    case "award":
      return <AwardSlide {...step} />;
    case "end":
      return (
        <>
          <p className={EYEBROW}>That&apos;s a wrap</p>
          <h1 className="font-display mt-[0.1em] text-[4em] leading-tight text-balance">
            Here&apos;s to {step.year + 1}
          </h1>
          <Link
            href={exitHref}
            className="bg-cream-50 text-rust-700 mt-[1.5em] inline-flex h-11 items-center rounded-xl px-5 text-sm font-bold"
          >
            Back to the club
          </Link>
        </>
      );
  }
}

/**
 * Shrinks a slide that's taller than the screen (a long title, a four-way
 * tie) until it fits, rather than scrolling. Hidden places hold their space,
 * so a slide is measured once, when it opens, and on resize.
 */
function FitToScreen({
  slide,
  children,
}: {
  slide: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const content = ref.current;
    const screen = content?.parentElement;
    if (!content || !screen) return;
    function fit() {
      if (!content || !screen) return;
      let scale = 1;
      content.style.fontSize = "1em";
      // Sizes don't all scale (a phone's minimum text), so a second pass
      // catches what the first missed.
      for (let pass = 0; pass < 2; pass++) {
        const over = screen.scrollHeight - screen.clientHeight;
        if (over <= 0) break;
        const height = content.offsetHeight;
        scale = Math.max(0.5, (scale * (height - over)) / height);
        content.style.fontSize = `${scale}em`;
      }
    }
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [slide]);
  return (
    <div ref={ref} className="flex w-full flex-col items-center">
      {children}
    </div>
  );
}

/** Shown, or holding its place until it is, so nothing shifts. */
const reveal = (shown: boolean) => (shown ? "animate-rise-in" : "invisible");

function AwardHeading({ award }: { award: ReadyAward }) {
  return (
    <>
      <p className={EYEBROW}>{SECTION_OF[award.kind]}</p>
      <h1 className="font-display mt-[0.1em] text-[2.6em] leading-[1.1] text-balance">
        {award.title}
      </h1>
      {award.note && (
        <p className="text-cream-100 mx-auto mt-[0.5em] max-w-[30em] text-[1.1em] italic">
          {award.note}
        </p>
      )}
    </>
  );
}

function NumbersSlide({ award, shown }: { award: ReadyAward; shown: number }) {
  return (
    <>
      <AwardHeading award={award} />
      <dl className="mt-[1.2em] flex flex-wrap items-start justify-center gap-[0.6em]">
        {award.outcome.winners.map((entry, i) => (
          <div
            key={i}
            className={cn(
              "bg-rust-700/60 rounded-[0.8em] px-[1em] py-[0.7em]",
              reveal(i < shown)
            )}
          >
            <dt className="font-display text-[2.2em] leading-tight">
              {entry.name}
            </dt>
            <dd className="text-rust-100 mt-[0.2em] text-[0.9em]">
              {entry.stat}
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
}

function AwardSlide({
  award,
  places,
  revealed,
}: {
  award: ReadyAward;
  places: YearReviewEntry[][];
  revealed: number;
}) {
  const isBook = award.kind === "book";
  const done = revealed === places.length;

  if (award.display === "winner") {
    const winners = places[0] ?? [];
    // A passing mention: just the next place, all of it if tied.
    const { runnersUp } = award.outcome;
    const secondPlace = runnersUp.filter(
      (e) => e.place === runnersUp[0]?.place
    );
    return (
      <>
        <AwardHeading award={award} />
        <ul
          className={cn(
            "mt-[1.2em] flex flex-wrap justify-center gap-x-[2em] gap-y-[1em]",
            reveal(done)
          )}
        >
          {winners.map((entry, i) => (
            <li key={i} className="flex items-center gap-[1em] text-left">
              {isBook && (
                <Cover
                  entry={entry}
                  className={
                    winners.length === 1
                      ? "h-[8em] w-[5.33em]"
                      : "h-[5em] w-[3.33em]"
                  }
                />
              )}
              <div className="min-w-0">
                <p className="font-display text-[2.4em] leading-tight">
                  {entry.name}
                </p>
                <p className="mt-[0.2em] text-[1.2em]">{entry.stat}</p>
                {entry.detail && (
                  <p className="text-rust-100 mt-[0.2em] text-[0.9em]">
                    {entry.detail}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
        {secondPlace.length > 0 && (
          <p
            className={cn("text-rust-100 mt-[1em] text-[0.9em]", reveal(done))}
          >
            <span className="text-cream-50 font-bold">Runners-up: </span>
            {secondPlace.map((e) => `${e.name} (${e.stat})`).join(" · ")}
          </p>
        )}
        <HowWorkedOut award={award} shown={done} />
      </>
    );
  }

  // Top place first on screen; places come in from the lowest.
  return (
    <>
      <AwardHeading award={award} />
      <ol className="mt-[1.2em] space-y-[0.5em] text-left">
        {places
          .map((entries, i) => ({ entries, shown: i < revealed }))
          .reverse()
          .flatMap(({ entries, shown }) =>
            entries.map((entry, j) => (
              <PodiumRow
                key={`${entry.place}-${j}`}
                entry={entry}
                isBook={isBook}
                className={reveal(shown)}
              />
            ))
          )}
      </ol>
      <HowWorkedOut award={award} shown={done} />
    </>
  );
}

// Font size first, then the circle in em of that.
const MEDAL = {
  1: "bg-cream-50 text-rust-700 text-[1.4em] size-[1.9em]",
  2: "bg-sage-200 text-muted-foreground text-[1.1em] size-[1.8em]",
} as Record<number, string>;
const PLACE = ["1st", "2nd", "3rd"];

/** 1st, 2nd and 3rd. Only first place gets its detail. */
function PodiumRow({
  entry,
  isBook,
  className,
}: {
  entry: YearReviewEntry;
  isBook: boolean;
  className: string;
}) {
  const first = entry.place === 1;
  return (
    <li className={cn("flex items-center gap-[0.8em]", className)}>
      {/* A fixed-width slot, so names line up whatever the medal's size. */}
      <span className="flex w-[3em] shrink-0 justify-center">
        <span
          className={cn(
            "font-display flex items-center justify-center rounded-full",
            MEDAL[entry.place] ??
              "bg-rust-700 text-cream-50 size-[1.8em] text-[1.1em]"
          )}
        >
          <span className="sr-only">
            {PLACE[entry.place - 1] ?? `Place ${entry.place}`}:{" "}
          </span>
          <span aria-hidden>{entry.place}</span>
        </span>
      </span>
      {isBook && (
        <Cover
          entry={entry}
          className={first ? "h-[4.4em] w-[2.93em]" : "h-[3.2em] w-[2.13em]"}
        />
      )}
      <div className="min-w-0">
        <p
          className={cn(
            "leading-tight",
            first ? "font-display text-[2em]" : "text-[1.4em] font-bold"
          )}
        >
          {entry.name}
        </p>
        <p
          className={cn(
            "leading-snug",
            first ? "text-[1.1em]" : "text-rust-100 text-[1em]"
          )}
        >
          {entry.stat}
        </p>
        {first && entry.detail && (
          <p className="text-rust-100 text-[0.85em] leading-snug">
            {entry.detail}
          </p>
        )}
      </div>
    </li>
  );
}

/** How the award is worked out, once its winners are out. */
function HowWorkedOut({ award, shown }: { award: ReadyAward; shown: boolean }) {
  return (
    <p
      className={cn(
        "text-rust-100 mx-auto mt-[1.5em] max-w-[45em] text-[max(0.7em,13px)]",
        reveal(shown)
      )}
    >
      {award.description}
    </p>
  );
}

/** A book's cover, sized by the slide (in em) rather than in pixels. */
function Cover({
  entry,
  className,
}: {
  entry: YearReviewEntry;
  className: string;
}) {
  return (
    <span className={cn("block shrink-0", className)}>
      <BookCover coverUrl={entry.coverUrl} title={entry.name} size="fill" />
    </span>
  );
}
