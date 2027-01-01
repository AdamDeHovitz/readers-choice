import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import {
  getMeetingResults,
  type Meeting,
} from "@readers-choice/contract/meetings";
import {
  getMeetingPhase,
  isVotingClosed,
  noNominationsNote,
} from "@readers-choice/core/meeting-schedule";
import { descriptionToPlainText } from "@readers-choice/core/sanitize-description";
import { useOperationQuery } from "@/api/queries";
import { Button } from "@/components/button";
import { EmptyState } from "@/components/empty-state";
import { ExpandableText } from "@/components/expandable-text";
import { LinkRow } from "@/components/link-row";
import { QueryStatus } from "@/components/query-status";
import { RowGroup } from "@/components/row-group";
import { Section } from "@/components/section";
import { ReportLink } from "@/components/report-link";
import { BookHeadingLink } from "@/features/books/book-history-link";
import { NominationNote } from "@/features/books/nomination-note";
import { colors, radius, space } from "@/theme";
import { Ballot } from "./ballot";
import { NominationRow, PastNominationRow } from "./nomination-row";
import { VoteWinner } from "./results";
import { count } from "@readers-choice/core/plural";

/** What there is to do at a meeting right now, by its phase. */
export function MeetingStage({ meeting }: { meeting: Meeting }) {
  switch (getMeetingPhase(meeting)) {
    case "nominating":
      return <Nominating meeting={meeting} />;
    case "voting":
      return <Voting meeting={meeting} />;
    case "awaiting_finalization":
      return <AwaitingPick meeting={meeting} />;
    case "finalized":
      return <Finalized meeting={meeting} />;
  }
}

function bookCount(meeting: Meeting): string {
  return count(meeting.nominations.length, "book");
}

function NoNominations({ meeting }: { meeting: Meeting }) {
  return <EmptyState {...noNominationsNote(meeting.canManage)} />;
}

/** The books, opening their history once the vote is over. */
function Nominations({ meeting }: { meeting: Meeting }) {
  const over = isVotingClosed(meeting);
  return (
    <RowGroup>
      {meeting.nominations.map((nomination) =>
        over ? (
          <PastNominationRow
            key={nomination.id}
            meeting={meeting}
            nomination={nomination}
          />
        ) : (
          <NominationRow
            key={nomination.id}
            meetingId={meeting.id}
            nomination={nomination}
          />
        )
      )}
    </RowGroup>
  );
}

function Nominating({ meeting }: { meeting: Meeting }) {
  const router = useRouter();
  return (
    <>
      <Button
        title="Nominate a book"
        onPress={() =>
          router.push({
            pathname: "/meetings/[id]/nominate",
            params: { id: meeting.id },
          })
        }
      />
      {meeting.nominations.length > 0 ? (
        <Section title="Nominated so far" description={bookCount(meeting)}>
          <Nominations meeting={meeting} />
        </Section>
      ) : (
        <EmptyState
          title="No nominations yet"
          description="Be the first to put a book forward."
        />
      )}
    </>
  );
}

function Voting({ meeting }: { meeting: Meeting }) {
  if (meeting.nominations.length === 0)
    return <NoNominations meeting={meeting} />;
  return (
    <>
      <Section title="Vote for a book" description={bookCount(meeting)}>
        <Ballot meeting={meeting} />
      </Section>
      {meeting.canManage && (
        <Section
          title="For admins"
          description="Only admins see the tally until voting closes."
        >
          <LinkRow
            href={{
              pathname: "/meetings/[id]/results",
              params: { id: meeting.id },
            }}
            icon="stats-chart-outline"
            label="Current results"
          />
          <PickBookButton meeting={meeting} variant="secondary" />
        </Section>
      )}
    </>
  );
}

function AwaitingPick({ meeting }: { meeting: Meeting }) {
  const query = useOperationQuery(getMeetingResults, {
    meetingId: meeting.id,
  });
  const results = query.data?.results;
  if (meeting.nominations.length === 0)
    return <NoNominations meeting={meeting} />;
  return (
    <>
      <Section title="Voting results">
        <QueryStatus query={query} loading="Counting the votes…" />
        {results && (
          <>
            <VoteWinner results={results} bookClubId={meeting.club.id} />
            {results.rounds.length > 0 && <ResultsLink meeting={meeting} />}
          </>
        )}
        {meeting.canManage && <PickBookButton meeting={meeting} />}
      </Section>
      <Section title="Nominated books" description={bookCount(meeting)}>
        <Nominations meeting={meeting} />
      </Section>
    </>
  );
}

function Finalized({ meeting }: { meeting: Meeting }) {
  const chosen = meeting.selectedBook;
  const nomination = meeting.nominations.find((n) => n.book.id === chosen?.id);
  // An admin's edits to a nomination show here too, as on the website.
  const book = nomination?.book ?? chosen;
  const description = descriptionToPlainText(
    book?.description ?? chosen?.description
  );
  const others = meeting.nominations.filter((n) => n !== nomination);
  return (
    <>
      {book && (
        <Section title="The book">
          <View style={styles.chosen}>
            <BookHeadingLink bookClubId={meeting.club.id} book={book} />
            {nomination && (
              <NominationNote
                note={nomination.nominationNote}
                nominator={nomination.nominatorName}
              />
            )}
            {nomination?.nominationNote && !nomination.isViewerNomination && (
              <ReportLink
                label="Report this note"
                target={{ kind: "nomination", bookOptionId: nomination.id }}
                what="this note"
              />
            )}
            {description !== "" && (
              <ExpandableText>{description}</ExpandableText>
            )}
          </View>
        </Section>
      )}
      {meeting.nominations.length > 0 && <ResultsLink meeting={meeting} />}
      {others.length > 0 && (
        <Section title="Also nominated">
          <Nominations meeting={{ ...meeting, nominations: others }} />
        </Section>
      )}
    </>
  );
}

function ResultsLink({ meeting }: { meeting: Meeting }) {
  return (
    <LinkRow
      href={{ pathname: "/meetings/[id]/results", params: { id: meeting.id } }}
      icon="stats-chart-outline"
      label="How the vote went"
      detail="Every round of the count"
    />
  );
}

function PickBookButton({
  meeting,
  variant,
}: {
  meeting: Meeting;
  variant?: "primary" | "secondary";
}) {
  const router = useRouter();
  return (
    <Button
      title="Pick the book"
      variant={variant}
      onPress={() =>
        router.push({
          pathname: "/meetings/[id]/pick",
          params: { id: meeting.id },
        })
      }
    />
  );
}

const styles = StyleSheet.create({
  chosen: {
    gap: space[4],
    padding: space[4],
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.lg,
  },
});
