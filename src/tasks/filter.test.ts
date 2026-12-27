import { expect, test } from 'vitest';
import { parseTaskListSearch } from './filter';

test.each([
  [{ search: 'fix login' }, { search: 'fix login' }],
  [{ search: '  login ' }, { search: 'login' }],
  [{ search: 2026 }, { search: '2026' }],
  [{ search: true }, { search: 'true' }],
  [{ search: 'ü'.repeat(120) }, { search: 'ü'.repeat(100) }],
  [{ search: '   ' }, {}],
  [{ search: ['login'] }, {}],
  [{ search: null }, {}],
  [{ assignee: 'me' }, { assignee: 'me' }],
  [{ assignee: 'none' }, { assignee: 'none' }],
  [{ assignee: 8 }, { assignee: 8 }],
  [{ assignee: 0 }, {}],
  [{ assignee: 1.5 }, {}],
  [{ assignee: 1_000_000_000 }, {}],
  [{ assignee: 'jonas' }, {}],
  [{ cancelled: 'shown' }, { cancelled: 'shown' }],
  [{ cancelled: true }, {}],
])('%j in the address is read as %j', (search, read) => {
  expect(parseTaskListSearch(search)).toEqual(read);
});
