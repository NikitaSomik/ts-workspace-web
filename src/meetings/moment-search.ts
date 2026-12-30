import type { Moment } from './transcript';

/** The moment a task is created from, as the address keeps it. */
export type MomentSearch = { user?: number | undefined; at?: string | undefined };

export function parseMomentSearch(search: Record<string, unknown>): MomentSearch {
  // Every key is named: the router keeps the raw value of a parameter left out here.
  return { user: parseUserId(search['user']), at: parseTime(search['at']) };
}

export const searchOf = ({ userId, saidAt }: Moment): MomentSearch => ({
  user: Number(userId),
  at: saidAt.toISOString(),
});

export const momentOf = ({ user, at }: MomentSearch): Moment | undefined =>
  user === undefined || at === undefined
    ? undefined
    : { userId: String(user), saidAt: new Date(at) };

const parseUserId = (value: unknown) =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : undefined;

function parseTime(value: unknown): string | undefined {
  const time = new Date(typeof value === 'string' ? value : Number.NaN);
  return Number.isNaN(time.getTime()) ? undefined : time.toISOString();
}
