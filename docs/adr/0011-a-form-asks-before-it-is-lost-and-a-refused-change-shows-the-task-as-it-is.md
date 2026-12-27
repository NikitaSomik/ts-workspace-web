# 0011. A form asks before it is lost, and a refused change shows the task as it is

- Status: accepted
- Date: 2026-12-27
- Implemented in: [#8](https://github.com/NikitaSomik/ts-workspace-web/pull/8)

## Context

Tasks are created, edited, given to someone and moved through their statuses by several people
at once. The monolith decides what is allowed: it answers `409` to a transition that is no
longer possible, `403` to someone who has become a viewer, `404` to a task that is gone. An edit
has no version to compare: the last one wins. The links of a task name the transitions of its
status, for everyone; whether the user may press them is in the permissions of the workspace.

## Decision

- A new task has an address, `/workspaces/<id>/tasks/new`, and opens in the panel. Once created,
  the task takes the form's place there, also when the filter leaves it out of the list.
- A button of a transition is there when the task has its link and the user has `work_on_tasks`.
  A task with no transition left is finished, and its assignee is only read.
- Only members who can work on tasks are offered as assignees. The monolith gives other members'
  roles and not their permissions, so this one rule is read from the role: a viewer cannot.
- Editing and a reason for blocking or cancelling open in the panel, in place of the buttons, and
  are not in the address. Cancelling warns that it is for good.
- Leaving a form with something typed in it asks first, on the page's links, Back, Escape and the
  closing of the tab. A change of the filter does not leave it, and the end of the session does
  not wait for it. "Cancel" beside "Save" gives the edit up without a question. While
  a form is being sent it cannot be given up, and leaving it warns that it may be saved;
  once it is saved, a user who was asked goes where they were going.
- A refusal is explained where the button was. After `409` the task is asked for again before the
  explanation appears; after `403` the permissions are, and the buttons go. The form
  of a task keeps what was typed when it is refused or not answered; a reason stays too, unless
  its transition is no longer possible.
- Changes of one task are sent one after the other, so the assignee chosen last is the one kept.

## Alternatives considered

- **Fields edited in place**, each saved on its own. Fewer clicks, but the API takes the title,
  the description and the date together, and three fields would overwrite each other. Revisit
  when it takes one of them.
- **The form in a dialog.** The list is out of reach under it, and it has no address.
- **A draft kept in the browser.** Nothing to ask about, but the text of a task would stay on a
  shared computer after the user has signed out.
- **Asking the server for the permissions of each member.** No role would be read here. It
  changes the monolith's contract for one rule; revisit when a role gets different rights.

## Consequences

- When the answer to a new task is lost on the way, sending the form again creates it twice: the
  API has no key to recognise the repeat.
- A colleague's edit made while the form is open is overwritten without a word. Revisit when
  people report lost edits: the API would then need a version of the task.
- When the session is over at the moment of saving, sign-in follows and what was typed is lost.
