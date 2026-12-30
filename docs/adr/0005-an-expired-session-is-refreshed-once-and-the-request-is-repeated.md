# 0005. An expired session is refreshed once, and the request is repeated

- Status: accepted
- Date: 2026-12-27
- Implemented in: [#1](https://github.com/NikitaSomik/ts-workspace-web/pull/1)

## Context

The access token lives 15 minutes, and scripts cannot read its cookie. The refresh token
rotates on every use, and one used again within 30 seconds is still served
([0025](https://github.com/NikitaSomik/php-workspace-service/blob/main/docs/adr/0025-refresh-token-families-and-reuse-detection.md)).

## Decision

- Every request goes through one client. On `401` it refreshes and repeats the request once,
  except for sign-in and the refresh itself. A `401` means nothing was done, so repeating a
  `POST` is safe.
- Requests that fail together wait for one refresh.
- When the refresh answers `401`, the user goes to sign-in and comes back to the same page.
  The way back accepts only paths of our own origin.
- A refresh that fails for another reason, such as the network, does not sign the user out.
- Whether someone is signed in is learnt from `GET /api/v1/profile`. Nothing about the
  session is kept in browser storage.
- Signing out clears the query cache and tells the other tabs.
- *Extended on 2026-12-27, in #6:* signing in and registering tell them too, and they ask for the
  profile again. A tab whose profile turns out to be another user's forgets every other answer
  and whatever was typed. It learns so on focus as well, when the message was lost.

## Alternatives considered

- **Refreshing on a timer.** Avoids the failed request, but keeps every forgotten tab alive
  and breaks after the laptop sleeps.
- **A lock shared by tabs.** The backend's 30-second window already covers tabs that refresh
  together.

## Consequences

- The first request after a pause takes three round trips.
- An unsent form survives a refresh, but not a sign-in.
- *Extended on 2026-12-30, in #26:* a request is done as whoever is signed in when it reaches
  the monolith. When another account signs in in another tab, this tab's requests are done as
  that account until it learns so from the message or on focus, and a request repeated after
  the refresh is one of them. Not closed now: it takes two accounts in one browser within
  seconds. The signal to close it, with the expected user's id on every write and a refusal
  from the services, is a shared computer among the users or a report of a change made as
  someone else.
