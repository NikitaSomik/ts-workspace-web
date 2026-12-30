# 0022. A task is created from a turn of the transcript, beside it

- Status: accepted
- Date: 2026-12-30
- Implemented in: [#24](https://github.com/NikitaSomik/ts-workspace-web/pull/24)

## Context

What a meeting agrees on becomes tasks, and the transcript
([0021](0021-a-transcript-stands-on-its-meetings-page-and-shows-by-itself.md)) has the words. The
monolith lets a task keep a reference to them, never the words
([0062](https://github.com/NikitaSomik/php-workspace-service/blob/main/docs/adr/0062-a-task-keeps-a-reference-to-the-words-it-came-from-never-the-words.md)):
the meeting, who spoke and when. It also lists the tasks of a meeting.

## Decision

- **A task is created from a turn**, the paragraph the page shows. Whoever may work on tasks has
  "Create task" beside every turn; a viewer does not.
- **The form opens beside the transcript**, at an address under the meeting that names who spoke and
  when. The words stand above the form, and the title is filled with them, up to 255 characters at
  the end of a word, and selected: typing replaces it.
- **The new task opens in the place of the form**, so that it is given to someone at once and the
  transcript stays where it was. The panel is the one of the tasks' page and closes to the meeting.
- **Words that led to a task are marked in yellow**, and under them stands a link to each task with
  its status, whatever that is. The colour is a token of its own, `mark`, and marks nothing else.
- **A task belongs to the turn its moment falls into**, from the start of the turn to its end, not
  only to one that begins at that very moment. Where one turn ends and the next begins is a rule of
  this client and may change; the tasks still find their words.
- **All the tasks of the meeting are read at once**, a hundred in a request. When they don't come,
  the transcript is read all the same and the page says that they are not shown.

## Alternatives considered

- **A task from a phrase.** What Transcript answers with, but it often holds half a sentence.
- **A task from words selected by hand.** The most exact, but hard with a keyboard and on a phone,
  and the monolith would have to keep where the selection begins and ends.
- **An empty title.** Nothing to clear, but the words are often the task already.
- **The button only under the pointer.** A calmer page, but neither a finger nor someone new finds
  it.
- **An assignee in the form.** One step less, for a change of the monolith that the common form
  would need as well. Revisit when tasks are often created and given away together.

## Consequences

- One turn may lead to several tasks, and all of them stand under it.
- A task whose words are no longer in the transcript is not shown on the meeting's page.
- Someone who speaks for long gets one long mark.
