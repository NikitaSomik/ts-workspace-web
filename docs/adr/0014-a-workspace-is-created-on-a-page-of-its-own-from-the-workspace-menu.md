# 0014. A workspace is created on a page of its own, from the workspace menu

- Status: accepted
- Date: 2026-12-27
- Implemented in: [#12](https://github.com/NikitaSomik/ts-workspace-web/pull/12)

## Context

Registration creates a workspace called "Personal", and most users have only that one, so the
side bar showed its name and no menu. The monolith creates a workspace from a name of up to 100
characters, makes the user its owner, and answers `201` with it. On the Free plan a user may own
one team workspace besides the personal one; another is refused with `403` `plan_limit_exceeded`,
whose body the OpenAPI file does not describe. Whether the limit is enforced depends on the
monolith's `BILLING_LIMITS`.

## Decision

- A new workspace has an address, `/workspaces/new`, and a page of its own: a name, "Create
  workspace" and "Cancel". It is not a panel, because it belongs to no workspace.
- The workspace menu in the side bar is there with one workspace too, and ends with "New
  workspace". The list of workspaces and the page of a user with none lead there as well.
- The name is trimmed, and an empty one or one over 100 characters is refused before it is sent;
  what the monolith refuses besides is shown under the field (0009).
- A created workspace opens its tasks, and the list of workspaces is asked for again. The form's
  address is replaced in the history, so Back leads to
  where the user came from.
- `403` is explained in our words, with the name kept: the Free plan includes one team workspace,
  and the team workspace has to move to a paid plan for another.
- The form asks before what was typed is lost, and "Cancel" gives it up without a question, as in
  0011. Opened by its address, "Cancel" leads to the first page.

## Alternatives considered

- **A dialog over the current page.** Less to build, but it has no address, and 0011 has turned
  forms in dialogs down for the same reason.
- **A button at the foot of the side bar.** Always in sight, but one more control for something a
  user does once or twice, and the menu of workspaces is where they are chosen anyway.
- **The monolith's `detail` for `403`.** Its words would follow the plan, but the contract does not
  promise the body. Revisit when the OpenAPI file describes it, or when billing is in the client
  and the explanation can lead to the plan.

## Consequences

- The menu opens for a user of one workspace, to show that one and the way to a new one.
- The side bar has no workspace on the form's page, as on the list of workspaces.
- A workspace cannot be renamed, left or deleted here yet, so one created by mistake stays.
- When the answer to a new workspace is lost on the way, sending the form again creates it twice.
- The end-to-end test creates a workspace for Marta on every run, and needs the monolith's plan
  limits off: she owns a team workspace already. Revisit when the monolith can delete a workspace.
