import { expect, test } from 'vitest';
import { parseWayBack } from './way-back';

test.each([
  ['/', '/'],
  ['/workspaces/3/tasks?status=todo#task-9', '/workspaces/3/tasks?status=todo#task-9'],
  ['http://localhost/members', '/members'],
])('%s leads back to a page of ours', (address, path) => {
  expect(parseWayBack(address)).toBe(path);
});

test.each([
  ['another site', 'https://evil.example/'],
  ['another site without a scheme', '//evil.example/'],
  ['another site with backslashes', '/\\evil.example/'],
  ['a path that becomes another site', '/a/..//evil.example/'],
  ['a script', 'javascript:alert(1)'],
  ['sign-in itself', '/sign-in?redirect=/'],
  ['sign-in with a slash', '/sign-in/'],
  ['sign-in in capitals', '/SIGN-IN'],
  ['registration', '/register'],
  ['a forgotten password', '/forgot-password'],
  ['a new password', '/reset-password#4c85'],
  ['an address that cannot be read', 'http://['],
  ['a number', 7],
  ['nothing', undefined],
])('%s is refused', (_, address) => {
  expect(parseWayBack(address)).toBeUndefined();
});
