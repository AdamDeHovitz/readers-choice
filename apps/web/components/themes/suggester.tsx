import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

/** Who suggested a theme: their picture and "Suggested by …". */
export function Suggester({
  person,
  className,
}: {
  person: { name: string; image: string | null };
  className?: string;
}) {
  return (
    <p className={cn("flex min-w-0 items-center gap-1.5", className)}>
      <Avatar className="size-5">
        {person.image && <AvatarImage src={person.image} alt="" />}
        <AvatarFallback className="bg-sage-200 text-muted-foreground text-[10px] font-bold">
          {person.name.charAt(0).toUpperCase()}
        </AvatarFallback>
      </Avatar>
      <span className="truncate">Suggested by {person.name}</span>
    </p>
  );
}
