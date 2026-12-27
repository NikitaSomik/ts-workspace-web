import { expect, test } from 'vitest';
import { dayOf, dueInWords, isOverdue } from './due-date';

const today = '2026-12-27';

test.each([
  ['2026-12-31', 'Dec 31'],
  ['2026-01-02', 'Jan 2'],
  ['2027-01-20', 'Jan 20, 2027'],
])('%s is written as %s', (dueDate, words) => {
  expect(dueInWords(dueDate, today)).toBe(words);
});

test.each([
  ['2026-12-26', 'todo', true],
  ['2026-12-27', 'todo', false],
  ['2026-12-28', 'in_progress', false],
  ['2026-12-01', 'blocked', true],
  ['2026-12-01', 'completed', false],
  ['2026-12-01', 'cancelled', false],
  [undefined, 'todo', false],
] as const)('due %s and %s: overdue is %s', (dueDate, status, overdue) => {
  expect(isOverdue({ dueDate, status }, today)).toBe(overdue);
});

test('today is the day where the user is', () => {
  expect(dayOf(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
  expect(dayOf(new Date(2026, 0, 6, 0, 30))).toBe('2026-01-06');
});
