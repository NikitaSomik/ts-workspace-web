import type { TaskDetails } from './task-changes';

const LONGEST_TITLE = 255;
const SHORTEST_TEXT = 3;
const LONGEST_DESCRIPTION = 2000;
const LONGEST_REASON = 500;

/** The words for a change refused as a whole. A task that is not here says so by itself. */
export function refusalInWords(kind: 'changed-meanwhile' | 'not-allowed'): string {
  switch (kind) {
    case 'changed-meanwhile':
      return 'Someone has changed this task meanwhile. This is how it is now.';
    case 'not-allowed':
      return 'You can no longer change tasks in this workspace.';
  }
}

export function whyNotTitle({ title }: TaskDetails): string | undefined {
  if (title === '') {
    return 'Enter a title.';
  }
  return lengthOf(title) > LONGEST_TITLE ? `Use ${LONGEST_TITLE} characters at most.` : undefined;
}

export function whyNotDescription({ description }: TaskDetails): string | undefined {
  if (description === undefined || isBetween(description, SHORTEST_TEXT, LONGEST_DESCRIPTION)) {
    return undefined;
  }
  return `Use from ${SHORTEST_TEXT} to ${LONGEST_DESCRIPTION} characters, or leave it empty.`;
}

export function whyNotReason(reason: string): string | undefined {
  return isBetween(reason, SHORTEST_TEXT, LONGEST_REASON)
    ? undefined
    : `Use from ${SHORTEST_TEXT} to ${LONGEST_REASON} characters.`;
}

/** As much of the words as a title holds, up to the end of a word. */
export function titleFrom(words: string): string {
  const text = words.trim().replaceAll(/\s+/gu, ' ');
  const characters = Array.from(text);
  if (characters.length <= LONGEST_TITLE) {
    return text;
  }
  const longest = characters.slice(0, LONGEST_TITLE).join('');
  if (characters[LONGEST_TITLE] === ' ') {
    return longest;
  }
  const end = longest.lastIndexOf(' ');
  return end === -1 ? longest : longest.slice(0, end);
}

const isBetween = (text: string, shortest: number, longest: number) =>
  lengthOf(text) >= shortest && lengthOf(text) <= longest;

/** In characters as the monolith counts them, where an emoji is one. */
const lengthOf = (text: string) => Array.from(text).length;
