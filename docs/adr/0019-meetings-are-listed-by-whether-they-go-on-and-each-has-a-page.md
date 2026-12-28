# 0019. Meetings are listed by whether they go on, and each has a page

- Status: accepted
- Date: 2026-12-29
- Implemented in: [#18](https://github.com/NikitaSomik/ts-workspace-web/pull/18)

## Context

Meet lists the meetings of a workspace, a page at a time, and starts, reads and ends one
([Meet's ADR 0007](https://github.com/NikitaSomik/go-meet-service/blob/main/docs/adr/0007-the-meetings-of-a-workspace-are-listed-for-whoever-may-view-it.md)).
People come to the list for one of two things: to join what is going on, or to find what was
said before. The call itself comes after this record
([0006](0006-the-meeting-room-is-our-interface-on-livekits-client.md)).

## Decision

- The list has two groups, "Now" and "Ended", each a query and pages of its own, the last started
  first. They are asked for again when the user comes back to the tab, not on a timer.
- A meeting is started from a panel beside the list, and its page opens at once. A name is
  optional: a meeting without one is called "Meeting" and told by when it began.
- Recording is off until it is chosen, and the form says that only sound is recorded and that
  everyone is told. The language is asked for only then. Closing
  the form asks about a typed name, not about these two choices, which take two clicks to repeat.
- An open meeting is a page, not a panel, at `/workspaces/<id>/meetings/<id>`. The call will open
  at the same address, so the link that is sent to the others is the link of the call.
- Only who started a meeting is offered to end it, after a question. One that has already ended
  counts as ended, and the page shows when.
- Both services are asked with one session: an expired one is refreshed once for the two of them.

## Alternatives considered

- **One list with a status in each row.** One query, but a meeting that has gone on for long sinks
  under the shorter ones that ended since.
- **A meeting in the panel beside the list**, as a task is. The call needs the width of the
  screen, and would have to move from the panel to a page when it begins.
- **Asking the list again every few seconds.** A meeting would show up by itself, at the cost of a
  request from every open tab; people send each other the link.
- **Who is in each meeting now.** Meet does not say it, and would have to ask LiveKit for every
  row.

## Consequences

- A meeting that starts while the list is open is seen when the tab is returned to or the page
  opened again.
- A meeting of another workspace of the user, opened under this one's address, is not here.
- The app's development server sends requests to Meet through the monolith's nginx, with the
  origin of the monolith: Meet refuses a change that comes from another.
