/** Which tasks of a workspace are looked at, as the address keeps it. */
export type TaskFilter = {
  search?: string | undefined;
  assignee?: 'me' | 'none' | number | undefined;
};

export type TaskListSearch = TaskFilter & { cancelled?: 'shown' | undefined };

const LONGEST_SEARCH = 100;
const LARGEST_USER_ID = 999_999_999;

export function parseTaskListSearch(search: Record<string, unknown>): TaskListSearch {
  // Every key is named: the router keeps the raw value of a parameter left out here.
  return {
    search: parseWords(search['search']),
    assignee: parseAssignee(search['assignee']),
    cancelled: search['cancelled'] === 'shown' ? 'shown' : undefined,
  };
}

/** The router reads `?search=2026` as a number and `?search=true` as a boolean. */
function parseWords(value: unknown): string | undefined {
  if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') {
    return undefined;
  }
  return Array.from(String(value).trim()).slice(0, LONGEST_SEARCH).join('') || undefined;
}

function parseAssignee(value: unknown): TaskFilter['assignee'] {
  if (value === 'me' || value === 'none') {
    return value;
  }
  const isUserId =
    typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= LARGEST_USER_ID;
  return isUserId ? value : undefined;
}
