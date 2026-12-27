import { UserIcon } from 'lucide-react';
import { Avatar, AvatarFallback } from '#components/ui/avatar';

/** The initials of a person, or a figure while their name is unknown; words always stand beside. */
export function PersonAvatar({ name }: { name: string | undefined }) {
  return (
    <Avatar size="sm" aria-hidden="true">
      <AvatarFallback className="text-[0.625rem]! font-medium text-foreground">
        {name === undefined ? <UserIcon className="size-3.5" /> : initials(name)}
      </AvatarFallback>
    </Avatar>
  );
}

function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  const ends = words.length > 1 ? [words.at(0), words.at(-1)] : words;
  return ends
    .map((word) => Array.from(word ?? '').at(0) ?? '')
    .join('')
    .toUpperCase();
}
