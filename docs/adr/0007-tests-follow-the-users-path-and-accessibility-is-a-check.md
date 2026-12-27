# 0007. Tests follow the user's path, and accessibility is a check in CI

- Status: accepted
- Date: 2026-12-27
- Implemented in: [#1](https://github.com/NikitaSomik/ts-workspace-web/pull/1)

## Context

The interface depends on three services. Tests against invented answers pass while the
product is broken.

## Decision

- Vitest with Testing Library covers screens. MSW answers with bodies typed by the generated
  contracts, so an answer of the wrong shape does not compile.
- Every screen has tests for loading, empty, refused and failed, not only for success.
- Playwright walks the main path against the real stack in Docker, at the commit the contract
  was copied from. It starts with signing in and out, and grows with the screens: register,
  invite, create a task, move it.
- axe runs on every screen in both themes, and any finding fails the build.
- Each page names its tab and moves the focus to its heading, and fits a screen 320 pixels
  wide. axe checks none of this, so tests of our own do.
- `make verify` runs everything CI runs, as in the other repositories.

## Alternatives considered

- **Only end-to-end tests.** The most honest, and too slow for every refusal.
- **Screenshot comparison.** Catches visual slips, but changes daily while the design is
  moving. Revisit after the first launch.

## Consequences

- CI of this repository has to start the monolith's stack. The monolith's repository is
  public, so that needs no secret.
- axe finds only part of accessibility problems; the keyboard path is still walked by hand.
