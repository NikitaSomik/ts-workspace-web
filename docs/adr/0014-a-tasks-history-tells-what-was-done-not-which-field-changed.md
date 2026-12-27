# 0014. A task's history tells what was done, not which field changed

- Status: accepted
- Date: 2026-12-28
- Implemented in: [#13](https://github.com/NikitaSomik/ts-workspace-web/pull/13)

## Context

The monolith keeps an audit log of each task (`GET /api/v1/tasks/{id}/audit-logs`): an entry
when the task is created, and one entry for each field a change touched, with the field's value
before and after. It records fields, not actions. A block is two entries, `status` from
`in_progress` to `blocked` and `block_reason` from nothing to the reason. Its `message` is the
monolith's own English ("Updated task status for …"), written once and not meant for this
screen. Who made the change is a user id; the names live in the workspace's members.

## Decision

The task panel shows the history, the latest first, one line per thing done:
who did it, what was done, and when.

- A change of status is named by the transition it was: a move to `in_progress` is "started the
  task" from `todo`, "requested changes" from `in_review` and "unblocked the task" from
  `blocked`; the other statuses have one word each.
- The other fields are told as actions: the new title in quotes, the due date set or removed,
  the description changed or removed, the task taken, assigned to someone or unassigned.
- A reason is not a line of its own: the task shows its current one.
- Who: "You", a member's name, "Someone who left" for a user who is no longer a member,
  "A member" while the members did not load, and "Someone" for a change no user made.
- When: the time for today, the day for this year, the day and the year before that.
- The client builds the words from the fields and never shows the monolith's `message`.

## Alternatives considered

- **The field and its two values** ("Status: In progress → Blocked"). It is the shape of the
  data, needs no table of words, and is what the audit log knows. It reads as a log for a
  developer, says nothing a user calls the change, and shows a reason twice.
- **The monolith's `message`.** Already written, but it speaks of "task status", names nobody
  and is worded for the monolith's logs, not for this screen.
- **A reason as part of its block or cancellation** ("blocked the task: Waiting for access").
  It keeps old reasons in sight, but needs entries joined by their time, which the audit log
  does not promise to share.

## Consequences

- A new field of a task needs words here before it is shown. Until then its entries are left
  out, and the type of the contract fails to compile when a field changes its type.
- A new status needs its words in the same place, and TypeScript's exhaustive `switch` says so.
- When the monolith one day records actions rather than fields, this table of words goes, and
  the history reads the actions it is given.
