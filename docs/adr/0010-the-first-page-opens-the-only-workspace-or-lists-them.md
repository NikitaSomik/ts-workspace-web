# 0010. The first page opens the only workspace, or lists them

- Status: accepted
- Date: 2026-12-27
- Implemented in: [#7](https://github.com/NikitaSomik/ts-workspace-web/pull/7)

## Context

Registration creates a workspace called "Personal", so most users have exactly one. Others are
invited into several. Everything a user works with is inside a workspace, and `/` is where
sign-in leads when no page was asked for.

## Decision

- With one workspace, `/` leads to its tasks and leaves no entry in the browser's history.
- With several, `/` lists them and the user chooses. Nothing remembers the last one.
- With none, `/` says so.
- The open workspace is in the address, `/workspaces/<id>/tasks`, and a menu in the side bar
  leads to the others.
- A workspace the user is not in and one that does not exist look the same, as the monolith
  answers `404` to both. Before saying so, the list is asked for once more: the user may have
  joined a moment ago.

## Alternatives considered

- **The last opened workspace.** Saves a click a day for users of several. It has to be kept in
  the browser, for each user, and to survive a workspace that is gone. Revisit when users of
  several workspaces ask for it.
- **Always the list.** The same page for everyone, but a page with one line on it for most.
- **The first workspace of the list.** No choice to make, and a user of several lands in one
  they did not choose.

## Consequences

- `/` looks different to users of one workspace and of several, and the tests cover both.
- The list of workspaces is loaded before any page behind the sign-in is shown. When it fails,
  none of them opens.
