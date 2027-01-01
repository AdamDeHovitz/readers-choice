import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type {
  YearReviewAward,
  YearReviewEntry,
} from "@readers-choice/contract/year-review";
import {
  nextPlace,
  REVEALS_LABEL,
} from "@readers-choice/core/year-review/display";
import { Badge } from "@/components/badge";
import { PlaceMark } from "@/components/place-mark";
import { Text } from "@/components/text";
import { BookHistoryLink } from "@/features/books/book-history-link";
import { BookCover } from "@/features/books/book-cover";
import { colors, fontFamily, radius, space } from "@/theme";
import { AwardNote } from "./award-note";
import { EditAwardButton } from "./edit-award-button";

/** One award: its podium or winners, and how it's worked out. */
export function AwardCard({
  bookClubId,
  year,
  award,
  canEdit,
}: {
  bookClubId: string;
  year: number;
  award: YearReviewAward;
  canEdit: boolean;
}) {
  const { outcome } = award;
  const faded = award.hidden || outcome.status !== "ready";

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text
          accessibilityRole="header"
          style={[styles.title, faded && styles.faded]}
        >
          {award.title}
        </Text>
        {canEdit && (
          <EditAwardButton bookClubId={bookClubId} year={year} award={award} />
        )}
      </View>
      {canEdit && (award.hidden || award.reveals) && (
        <View style={styles.badges}>
          {award.hidden && <Badge label="Hidden from members" />}
          {award.reveals && <Badge label={REVEALS_LABEL[award.reveals]} />}
        </View>
      )}
      <View style={[styles.body, faded && styles.faded]}>
        {award.note && <AwardNote>{award.note}</AwardNote>}
        <Outcome award={award} bookClubId={bookClubId} />
      </View>
      <HowItWorks>{award.description}</HowItWorks>
    </View>
  );
}

/** Who won, or why nobody has yet. */
function Outcome({
  award,
  bookClubId,
}: {
  award: YearReviewAward;
  bookClubId: string;
}) {
  const { outcome } = award;
  const isBook = award.kind === "book";
  if (outcome.status !== "ready") {
    return (
      <Text variant="caption" muted>
        {outcome.reason}
      </Text>
    );
  }
  if (award.display === "podium") {
    // Only first place gets its detail, so the card stays short and the
    // runners-up don't get picked apart.
    return [...outcome.winners, ...outcome.runnersUp].map((entry, index) => (
      <Entry
        key={index}
        bookClubId={bookClubId}
        entry={entry}
        isBook={isBook}
        showPlace
        featured={entry.place === 1}
      />
    ));
  }
  const runnersUp = nextPlace(outcome.runnersUp);
  return (
    <>
      {outcome.winners.map((entry, index) => (
        <Entry
          key={index}
          bookClubId={bookClubId}
          entry={entry}
          isBook={isBook}
          featured
        />
      ))}
      {runnersUp.length > 0 && (
        <Text variant="caption" muted>
          Runners-up:{" "}
          {runnersUp.map((e) => `${e.name} (${e.stat})`).join(" · ")}
        </Text>
      )}
    </>
  );
}

function Entry({
  bookClubId,
  entry,
  isBook,
  showPlace = false,
  featured,
}: {
  bookClubId: string;
  entry: YearReviewEntry;
  isBook: boolean;
  showPlace?: boolean;
  featured: boolean;
}) {
  const content = (
    <>
      {showPlace && <PlaceMark place={entry.place} />}
      {isBook && (
        <BookCover coverUrl={entry.coverUrl} title={entry.name} size="xs" />
      )}
      <View style={styles.entryText}>
        <Text variant={featured ? "heading" : "bodyBold"}>{entry.name}</Text>
        <Text variant={featured ? "body" : "caption"} muted={!featured}>
          {entry.stat}
        </Text>
        {featured && entry.detail && (
          <Text variant="caption" muted>
            {entry.detail}
          </Text>
        )}
      </View>
    </>
  );
  if (!entry.bookId) return <View style={styles.entry}>{content}</View>;
  return (
    <BookHistoryLink
      bookClubId={bookClubId}
      bookId={entry.bookId}
      label={[
        showPlace && `Number ${entry.place}`,
        entry.name,
        entry.stat,
        featured && entry.detail,
      ]
        .filter(Boolean)
        .join(", ")}
      style={styles.entry}
    >
      {content}
    </BookHistoryLink>
  );
}

function HowItWorks({ children }: { children: string }) {
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={styles.how}
      >
        <Text variant="caption" style={styles.howLabel}>
          How it&apos;s worked out
        </Text>
      </Pressable>
      {open && (
        <Text variant="caption" muted>
          {children}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space[3],
    padding: space[4],
    paddingBottom: space[2],
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.lg,
  },
  header: { flexDirection: "row", alignItems: "flex-start", gap: space[3] },
  title: {
    flex: 1,
    fontFamily: fontFamily.display,
    fontSize: 24,
    lineHeight: 30,
  },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: space[2] },
  body: { gap: space[3] },
  faded: { opacity: 0.6 },
  entry: { flexDirection: "row", alignItems: "center", gap: space[3] },
  entryText: { flex: 1 },
  how: { minHeight: 44, justifyContent: "center" },
  howLabel: { color: colors.primary, fontFamily: fontFamily.bodyBold },
});
