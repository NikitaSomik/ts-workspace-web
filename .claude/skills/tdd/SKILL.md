---
name: tdd
description: Write a behaviour of ts-workspace-web test first, one test and its code at a time. Use while building or fixing anything a test can pin, and when Nikita asks for test-first work.
---

# One test, then its code

Adapted from [Matt Pocock's `tdd`](https://github.com/mattpocock/skills/tree/main/skills/engineering/tdd)
to the tests of this client ([0007](../../../docs/adr/0007-tests-follow-the-users-path-and-accessibility-is-a-check.md)).

## The loop

1. Take one case of the plan and write its test. Run it: it fails, and for the reason the case
   is about, not a typo or a missing import.
2. Write the least code that makes it pass.
3. Take the next case. What the last one taught may change it.

Do not write all the tests first: they pin what the code was imagined to do. Tidying waits
until the cases are green. A bug gets a test that fails because of it before it is fixed.

## Where a test goes

| What it pins | Where |
|---|---|
| What a user does and sees on a screen, each refusal included | Vitest, `open('/address')` with the monolith played by MSW |
| A pure rule with many cases (an address, a time to wait) | Vitest, `test.each` on the function |
| That the client and the monolith understand each other, on the main path | Playwright, `e2e/` |

A case the plan did not give a place is asked about, not guessed.

## What makes a test worth keeping

- It uses the page as a user does, by role and label, and survives a rewrite of the component.
- Its expected value comes from the plan, the contract or the design, never from running the
  code.
- The played monolith answers only what the real one can: a body of the generated types, and a
  status and headers seen in its answer. Ours are not mocked.
- It waits for what the user would see next. After a click that leads to another page, first
  find something only that page has.

Signs of a bad one: it breaks on a refactor, it repeats the code's own computation, it reads
the query cache when the screen would tell.
