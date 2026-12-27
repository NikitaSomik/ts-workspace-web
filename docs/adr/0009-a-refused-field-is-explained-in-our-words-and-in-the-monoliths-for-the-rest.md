# 0009. A refused field is explained in our words, and in the monolith's for the rest

- Status: accepted
- Date: 2026-12-27
- Implemented in: [#5](https://github.com/NikitaSomik/ts-workspace-web/pull/5)

## Context

A `422` of the monolith names the refused field and gives a sentence in English, Symfony's or
the module's own. It has no code that a client could turn into words of its own. Some rules
cannot be checked in the browser, such as a password known from a breach.

## Decision

- What a user gets wrong most often is checked before the request and explained in our words:
  an empty name, an incomplete address, a password that is too short.
- Everything else the monolith refuses is shown at the field it names, in its own words. When
  a field has several reasons, the first is shown.
- A `422` that names none of the form's fields is a failure, not a refusal: the page says that
  Workspace isn't answering.
- The first refused field takes the focus.

## Alternatives considered

- **Codes of the errors in the monolith, and all the words here.** One tone everywhere, but it
  changes every module's errors first, and a new rule has no words until this client learns it.
  Revisit when the screens are translated, or when a sentence of the monolith confuses users.
- **Only the monolith's words.** Nothing is written twice, but every slip costs a request, and
  registration allows ten an hour for an address.

## Consequences

- The shortest password is written in two places. When the monolith asks for a longer one, its
  own sentence appears until ours is changed.
- The tone differs between the two kinds of explanation.
