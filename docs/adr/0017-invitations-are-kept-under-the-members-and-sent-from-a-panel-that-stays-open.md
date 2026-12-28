# 0017. Invitations are kept under the members, and sent from a panel that stays open

- Status: accepted
- Date: 2026-12-28
- Implemented in: [#16](https://github.com/NikitaSomik/ts-workspace-web/pull/16)

## Context

Someone joins a workspace by accepting an invitation sent to their email. Those with the
`manage_workspace` permission send it, see what became of it, send it again and cancel it. It
expires in a week, takes a place of the plan while it waits, and an address gets only a few
emails until it has had none for a week. The monolith refuses to send for reasons that ask for
different steps: the plan is full, the address has had enough emails, too many invitations of
the user are unanswered, or the person is invited or a member already.

## Decision

- The invitations that wait, were declined or have expired stand under the members, for those
  who manage the workspace. An accepted one is a member, and a cancelled one is gone.
- The form is a panel beside that page, with an address of its own, like the form of a new task.
  After an invitation is sent it stays open, keeps the role and empties the email, for the next
  person. The role starts as "Member", and the form says what the chosen one lets do.
- Each reason for a refusal has its own words, with the numbers of the plan and the time to wait
  that the monolith gives. What is wrong with the address is said under it, the rest over the
  form, and what was typed stays.
- "Send again" is sent at once. "Cancel" is asked about first: the link stops working for good,
  and a new invitation is one more of the few emails the address may get.
- An invitation that is not there any more when it is sent again or cancelled may have been
  accepted, so the members are asked for again with the invitations.

## Alternatives considered

- **A page of its own for invitations.** Room for more, but a full plan is solved by cancelling an
  invitation or removing a member, and both lists would not be on one screen.
- **A dialog instead of a panel.** Nothing new to learn, but it covers the list that shows who is
  invited already, and has no address to send to someone.
- **Closing the form after each invitation.** One thing done, one form gone, but a team is invited
  several people at a time.
- **Several addresses in one form.** Faster for a large team, but each address can be refused for
  a reason of its own, and the monolith takes one at a time. It is worth another look when owners
  invite tens of people at once.

## Consequences

- The panel, the page it opens beside and "Show more" are no longer the tasks' own: they are in
  `src/ui/`, and the panel is told which page it closes to.
- The words for a full plan do not lead to a larger one, as the client has no screen for the plan
  yet. They change when it does.
- The client says what each role lets do. When the monolith gives a role another permission, these
  words change with it.
- An expired invitation whose address was invited again stays in the monolith's list, and nothing
  in the answer tells it from one that can still be sent. Its "Send again" is refused, and the
  words say that a newer one may have replaced it. The button goes once the monolith marks such
  invitations or leaves them out.
