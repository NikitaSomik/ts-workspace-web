# 0013. A task is deleted after a question, and one already gone counts as deleted

- Status: accepted
- Date: 2026-12-27
- Implemented in: [#11](https://github.com/NikitaSomik/ts-workspace-web/pull/11)

## Context

The monolith deletes a task for good: there is no bin and no undo. Only owners may do it
(`delete_tasks`), and its contract says what deleting is for: a task created by mistake, while one
that is no longer needed is cancelled, with a reason. It answers `204`, `403` to someone who is no
longer an owner, and `404` to a task that is not there, also one another owner has just deleted.

## Decision

- "Delete" stands beside "Edit" in the panel of a task, in any status, when the user has
  `delete_tasks`.
- It asks first, in a dialog that names the task, says that it can't be brought back and points to
  cancelling for a task that is no longer needed. "Keep task" and Escape leave it alone.
- While the deletion is being sent the question can be neither answered again nor given up. When it
  is not answered, the question stays with the reason, to be sent again.
- A deleted task closes the panel onto the list it was opened from, with its filter, once the list
  has been asked for again without it. The task's address is replaced in the history, so Back does
  not lead to it. The list's heading takes the focus, and a notice names the task until the user
  goes to another address.
- `404` is taken as done once the list of workspaces, asked for again, still has the task's
  workspace: then someone else has deleted it. Without it the user has left, and the page says the
  workspace is out of reach. `403` asks for the permissions again, the button goes, and the panel
  says that the user can no longer delete tasks.
- What follows the answer is done by the deletion itself, not by the button, so that it happens
  also when the panel has gone away meanwhile.

## Alternatives considered

- **Deleting without a question, with an undo.** One click fewer, but the API has no way to bring
  a task back, and an undo would have to hold the request back on a timer, which a closed tab loses.
- **"The task had already been deleted" for `404`.** More exact, but it asks the user to read about
  a difference that changes nothing for them.
- **Every `404` taken as done.** Simpler, but the monolith answers `404` also to someone removed
  from the workspace, who would be told that a task still there is deleted.
- **The notice kept in the address or in the history's state.** It would come back on a reload or on
  Back, long after the deletion. It is kept by the list's route beside the panel instead, and lives
  as long as the address it was given for.
- **A button only for tasks that were never started.** Closer to "created by mistake", but it is a
  rule of the monolith's to make, and it has not made it.

## Consequences

- An owner can delete a task someone has worked on for weeks, history and all, after one question.
  Revisit when it happens by mistake: the monolith would then need a bin or a narrower rule.
- A user who deletes a task and reloads at once sees no notice; the list without the task is the
  only sign.
