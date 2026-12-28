# 0018. The secret of an invitation leaves the address and stays in the tab

- Status: accepted
- Date: 2026-12-28
- Implemented in: [#17](https://github.com/NikitaSomik/ts-workspace-web/pull/17)

## Context

The letter's link is `/invitation#<secret>`. The fragment is not sent to a server (the monolith's
[ADR 0057](https://github.com/NikitaSomik/php-workspace-service/blob/main/docs/adr/0057-the-worker-creates-an-invitations-link-as-it-sends-the-email.md)),
and whoever has the secret can see the invitation and decline it. Accepting needs an account with
the invited email, so many people sign in or register on the way, and must come back to the
invitation they came for.

## Decision

- The page takes the secret from the fragment, replaces the address with `/invitation` before
  anything is drawn, and keeps the secret in this tab's `sessionStorage`. It is erased when the
  invitation is accepted, declined or found to be gone.
- Sign-in and registration get only `redirect=/invitation`. The invited email goes along in the
  history's entry, which no server sees, and fills the form.
- After signing in or registering the user is back at the invitation and presses "Accept". Joining
  is never a side effect of having an account.
- The page needs no session. Signed out, it offers to create an account, to sign in and to
  decline. Signed in with another email, it says whose invitation it is and offers to sign out.
- A link that was used, cancelled, replaced, cut short or has expired leads to one page, as the
  monolith gives one answer to them all.
- Declining is asked about first, because the link stops working for good.

## Alternatives considered

- **The secret in the way back, `redirect=/invitation#…`.** No storage, but the secret becomes a
  part of the query, and so of the server's log at the next reload.
- **The secret in the fragment of every page on the way.** It never reaches a server, but it stays
  on the screen, in the history and in whatever the user copies, and each page has to carry it.
- **The secret in memory only.** Nothing is stored, but a reload during registration loses the
  invitation.
- **Joining at once after registration.** One press fewer, but the user would join a workspace
  without having agreed to.

## Consequences

- A script on our page can read `sessionStorage`, as it could read the address. Only the session
  itself is out of its reach ([0005](0005-an-expired-session-is-refreshed-once-and-the-request-is-repeated.md)).
- Another tab does not know the secret. Someone who sets a forgotten password from a letter opens
  the invitation from its own letter again.
- The route's loader asks for the invitation and for who is signed in, each time the page opens
  and when someone signs in or out in another tab. The invitation is not a query, an exception to
  [0003](0003-tanstack-query-holds-the-servers-answers-and-the-url-what-the-user-looks-at.md): the
  secret would be its key, and nothing else reads the answer.
- A browser that blocks storage keeps the secret in memory, and a reload loses it.
