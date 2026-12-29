const DAY = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

export const dayInWords = (date: Date) => DAY.format(date);

const TIME = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });

export const timeInWords = (at: Date) => TIME.format(at);

/** The day and the time where the user is, with the year only when it is not this one. */
export function momentInWords(at: Date): string {
  const day = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    ...(at.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }),
  }).format(at);
  return `${day}, ${timeInWords(at)}`;
}

/** How long it lasted, to the minute: `1 hr 5 min`. */
export function durationInWords(from: Date, to: Date): string {
  const minutes = Math.floor((to.getTime() - from.getTime()) / 60_000);
  return minutes < 1 ? 'Under a minute' : minutesInWords(minutes);
}

export function minutesInWords(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const parts = [hours > 0 && `${hours} hr`, minutes % 60 > 0 && `${minutes % 60} min`];
  return parts.filter((part) => part !== false).join(' ');
}
