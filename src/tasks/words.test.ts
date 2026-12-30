import { expect, test } from 'vitest';
import { titleFrom } from './words';

test.each([
  { words: ' Fix the\n login  now. ', title: 'Fix the login now.' },
  { words: 'a'.repeat(255), title: 'a'.repeat(255) },
  { words: `${'a'.repeat(250)} login page`, title: 'a'.repeat(250) },
  { words: `${'a'.repeat(249)} login page`, title: `${'a'.repeat(249)} login` },
  { words: 'a'.repeat(300), title: 'a'.repeat(255) },
  { words: '🚀'.repeat(300), title: '🚀'.repeat(255) },
])('a title takes whole words, 255 characters at most ($title)', ({ words, title }) => {
  expect(titleFrom(words)).toBe(title);
});
