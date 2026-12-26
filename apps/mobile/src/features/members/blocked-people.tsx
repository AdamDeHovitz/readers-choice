import { listBlockedPeople } from "@readers-choice/contract/moderation";
import { useOperationQuery } from "@/api/queries";
import { Alert } from "@/components/alert";
import { ActionRow, RowGroup } from "@/components/row-group";
import { Section } from "@/components/section";
import { useBlock } from "./use-block";

/** Who you blocked, for Settings. Nothing until there's someone. */
export function BlockedPeople() {
  const query = useOperationQuery(listBlockedPeople, {});
  const blocking = useBlock();
  const people = query.data?.people ?? [];
  if (query.error) return <Alert message={query.error.message} />;
  if (people.length === 0) return null;
  return (
    <Section
      title="Blocked people"
      description="You don't see their notes or theme ideas."
    >
      <RowGroup>
        {people.map((person) => (
          <ActionRow
            key={person.id}
            label={`Unblock ${person.name}`}
            disabled={blocking.pending}
            onPress={() => blocking.unblock(person.id)}
          />
        ))}
      </RowGroup>
      {blocking.error && <Alert message={blocking.error.message} />}
    </Section>
  );
}
