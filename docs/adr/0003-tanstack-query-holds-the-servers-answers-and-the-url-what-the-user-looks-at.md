# 0003. TanStack Query holds what the server said, the URL holds what the user looks at

- Status: accepted
- Date: 2026-12-27
- Implemented in: [#1](https://github.com/NikitaSomik/ts-workspace-web/pull/1)

## Context

Most state on these screens is a copy of the server's. The rest is what the user is looking
at: the workspace, the filter, the open task. People share links to exactly that.

## Decision

- TanStack Query owns every answer. No global store.
- TanStack Router owns the view: workspace, filter, search and open task are typed parts of
  the URL. Reload, Back and a sent link show the same screen.
- A change is shown after the server accepts it. The button shows progress, and a refusal is
  explained where it was pressed.
- After a change, the affected queries are asked again. They are asked again when the window
  regains focus.
- Each status group of the task list is its own request with `filter[status]`. Its total is
  the number in the heading, and cancelled tasks are asked for one row until opened.
  *Extended on 2026-12-27, in #7:* what is due soonest stands first and what has no date last;
  completed and cancelled tasks go from the newest. "Show more" asks for 20 more. How many were
  shown is not in the URL: a sent link opens at the first 20.
  *Changed on 2026-12-27, in #8:* another filter leaves the open task as it is, also when the
  list no longer has it: people look for one task while they read another. In #7 it was closed.
- Polling only where something is awaited: a transcript in the queue, a plan after Checkout.
  It slows down and then stops with a message.

## Alternatives considered

- **Redux or Zustand for everything.** Repeats by hand what a query cache does.
- **React Router.** Better known, but search parameters are untyped strings, and filters are
  half of this interface.
- **Optimistic updates.** Feels instant, but a task's transition can be refused with `409`,
  and the interface would take back what it showed. Revisit for dragging on a board.
- **Server-sent events.** Colleagues' changes would appear at once. It needs a new part in
  the backend; revisit when people report stale lists.

## Consequences

- A colleague's change appears on focus or on the next request, not immediately.
- The list makes up to six small requests. Revisit if that is measured to be slow.
