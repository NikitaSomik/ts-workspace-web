import { whenIn } from '../ui/words';
import type { Places, SendingRefusal } from './invitation-changes';

export function whyNotSent(refusal: SendingRefusal): string {
  switch (refusal.kind) {
    case 'full':
      return `${placesInWords(refusal.places)} Cancel an invitation or remove a member to free a place.`;
    case 'emails-exhausted':
      return `This address has got as many invitations as it can for now. Try again ${whenIn(refusal.minutes)}.`;
    case 'unanswered':
      return `Too many of your invitations are still unanswered. Try again ${whenIn(refusal.minutes)}.`;
  }
}

function placesInWords(places: Places | undefined): string {
  if (places === undefined) {
    return 'All places of your plan are taken.';
  }
  const members = counted(places.members, 'member');
  const invitations = counted(places.invitations, 'waiting invitation');
  return `All ${places.limit} places of your plan are taken: ${members} and ${invitations}.`;
}

const counted = (count: number, what: string) => `${count} ${what}${count === 1 ? '' : 's'}`;
