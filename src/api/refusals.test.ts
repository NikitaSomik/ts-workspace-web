import { expect, test } from 'vitest';
import { UnexpectedAnswerError } from './errors';
import { refusedFields, retryAfterMinutes } from './refusals';

const answer = (headers: Record<string, string> = {}) =>
  new Response(null, { status: 422, headers });

const refused = (pointer: string, detail: string) => ({ detail, source: { pointer } });

test('each refused field has the first of its reasons', () => {
  const document = {
    errors: [
      refused('/email', 'Not an email.'),
      refused('/password', 'Too short.'),
      refused('/password', 'Leaked.'),
    ],
  };

  expect(refusedFields(document, answer(), ['name', 'email', 'password'])).toEqual({
    email: 'Not an email.',
    password: 'Too short.',
  });
});

test.each([
  ['names no field', { errors: [{ detail: 'No.' }] }],
  ['names a field the form does not have', { errors: [refused('/token', 'No.')] }],
  ['has no document', undefined],
])('a refusal that %s is unexpected', (_, document) => {
  expect(() => refusedFields(document, answer(), ['password'])).toThrow(UnexpectedAnswerError);
});

test.each([
  ['3601', 61],
  ['60', 1],
  ['1', 1],
  ['0', undefined],
  ['Sun, 27 Dec 2026 03:00:00 GMT', undefined],
])('Retry-After: %s is %s minutes', (header, minutes) => {
  expect(retryAfterMinutes(answer({ 'Retry-After': header }))).toBe(minutes);
});

test('an answer without Retry-After names no time', () => {
  expect(retryAfterMinutes(answer())).toBeUndefined();
});
