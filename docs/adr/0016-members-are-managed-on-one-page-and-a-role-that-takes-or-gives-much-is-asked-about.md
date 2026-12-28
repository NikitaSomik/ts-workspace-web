# 0016. Members are managed on one page, and a role that takes or gives much is asked about

- Status: accepted
- Date: 2026-12-28
- Implemented in: [#14](https://github.com/NikitaSomik/ts-workspace-web/pull/14)

## Context

Every member of a workspace may see who else is in it. Someone with the `manage_workspace`
permission also sees the emails, changes the others' roles and removes them. Anyone may leave,
except the only owner. A member who is removed, leaves or becomes a viewer loses their
unfinished tasks at once: the monolith leaves those tasks without an assignee, and giving the
role back does not return them.

## Decision

- The members have a page of their own, the third in the workspace's navigation, for every
  member. The role is chosen in the member's row, and "Remove" is beside it. Both are there only
  with `manage_workspace`, and never in the user's own row, which has "Leave workspace" instead.
- Making a viewer a member is sent at once. Any other change of a role is asked about first, as is
  removing and leaving, and the question says what follows. In some browsers one press of an
  arrow key changes a select, so an owner would lose the workspace to a slip.
- Someone alone in a workspace is not offered to leave it: they are its only owner, and there is
  nobody to hand it to.
- A member someone else removed meanwhile counts as removed, as a deleted task does
  ([0013](0013-a-task-is-deleted-after-a-question-and-one-already-gone-counts-as-deleted.md)). A
  refused change is explained over the list, and the list is asked for again.
- After leaving, the first page opens and decides where to go
  ([0010](0010-the-first-page-opens-the-only-workspace-or-lists-them.md)).

## Alternatives considered

- **Every change of role at once.** One step fewer, but a slip in a select would take away
  someone's tasks for good, or make an owner who can remove the user.
- **Every change of role after a question.** One rule for all three, but a question that has
  nothing to warn about teaches people to press "yes" without reading.
- **A page or a panel for each member.** Room for more about a person, but there is nothing more
  to show than the row already does.

## Consequences

- The questions share one dialog, `src/ui/question.tsx`, with the deletion of a task.
- The client says that tasks lose their assignee, which is the monolith's rule. When that rule
  changes, these words change with it.
- The list has no pages, as the monolith's answer has none. A workspace whose members no longer
  fit in one answer needs both.
