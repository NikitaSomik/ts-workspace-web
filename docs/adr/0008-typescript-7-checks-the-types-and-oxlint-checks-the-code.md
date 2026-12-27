# 0008. TypeScript 7 checks the types and Oxlint checks the code

- Status: accepted
- Date: 2026-12-27
- Implemented in: [#1](https://github.com/NikitaSomik/ts-workspace-web/pull/1)

## Context

TypeScript 7 is the native, faster compiler. `typescript-eslint` accepts TypeScript only
below 6.1, so choosing it means staying on the old one. There is no code yet, so nothing has
to be migrated.

## Decision

- TypeScript 7 for the application, Oxlint with type-aware rules for the lint, Prettier for
  the format.
- These rules are errors from the first commit: an unhandled promise, an incomplete `switch`,
  `any` and values that come from it, the rules of hooks, and the `jsx-a11y` set.
- `oxlint-tsgolint` and TypeScript are updated together, because its version follows the
  compiler's.
- Oxlint does not read CSS. The rule about raw colours from
  [0012](0012-components-come-from-shadcn-ui-on-tailwind-and-live-in-our-repository.md) is
  Stylelint's.

### No `any`, with no exceptions

- Written `any` is an error, in tests too: `no-explicit-any` and `no-unsafe-function-type`,
  with `strict` for a parameter without a type.
- An `any` that arrives from a library is an error where it is used: the `no-unsafe-*` rules
  for assignment, argument, call, member access and return. `JSON.parse` and
  `Response.json()` are read as `unknown` and checked.
- A cast that claims more than is known is an error: `no-unsafe-type-assertion`, also through
  `unknown`, and `no-non-null-assertion`. `as const` stays allowed.
- `@ts-ignore`, `@ts-expect-error` and `@ts-nocheck` are errors.
- A comment that switches a rule off fails `make verify`, whether it says `oxlint-disable` or
  `eslint-disable`. Oxlint obeys such comments, so a search over the source refuses them.
- `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes` are on, so an element of a list
  may be missing.
- A value from outside our API, such as browser storage or an address, is parsed once at the
  edge into a typed value.
- A type guard (`value is Task`) can lie and no rule sees it. Guards live only at that edge,
  each with a test for a refused value.

These rules are for the code we write. The API types and the route tree are generated, are
not linted, and are never edited.

## Alternatives considered

- **ESLint with typescript-eslint on TypeScript 6.** The widest choice of plugins and the
  most familiar. It holds the compiler back, and we have no rule that needs it.
- **Biome.** One tool for lint and format, with its own type inference instead of the
  compiler's.
- **ESLint beside Oxlint.** Every plugin stays available, at the cost of two configurations.
- **Oxfmt instead of Prettier.** Faster, but still before its version 1; this code is
  formatted in about a second. Revisit at its 1.0.

## Consequences

- Two of the 61 type-aware rules of `typescript-eslint` are missing: `naming-convention` and
  `prefer-destructuring`. We need neither.
- Revisit when a plugin we need exists only for ESLint.
