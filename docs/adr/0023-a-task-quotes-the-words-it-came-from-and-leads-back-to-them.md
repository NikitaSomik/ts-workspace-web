# 0023. A task quotes the words it came from and leads back to them

- Status: accepted
- Date: 2026-12-30
- Implemented in: [#25](https://github.com/NikitaSomik/ts-workspace-web/pull/25)

## Context

A task created from a transcript
([0022](0022-a-task-is-created-from-a-turn-of-the-transcript-beside-it.md)) keeps which meeting it
came from, who spoke and when, and not the words
([0062](https://github.com/NikitaSomik/php-workspace-service/blob/main/docs/adr/0062-a-task-keeps-a-reference-to-the-words-it-came-from-never-the-words.md)).
Whoever is given the task sees it in the list of tasks, away from the meeting, and wants to know
what was meant.

## Decision

- **The panel of a task quotes the turn its origin falls into**, with who said it, when, and a link
  with the name of the meeting. The meeting is read from Meet and the words from Transcript, each
  time, and both decide who may see them. A long turn is cut after six lines: all of it stands
  behind the link.
- **The link leads to the words in the transcript.** The address ends with the place of the turn on
  the page (`#said-8-1798…`). Once the transcript is there, the page scrolls to the turn, gives it
  the focus and a background of its own. The panel closes, because on a phone it would cover the
  words; the task is a link under them.
- **The task doesn't wait for its quote.** While the words are read, when a service isn't answering,
  when the meeting is out of reach and when the words are no longer in the transcript, the panel
  says so in the place of the quote, and the rest of the task works.

## Alternatives considered

- **The moment in the search, as the form has it.** It would survive a change of where turns begin,
  but every link to the meeting would have to say that there is none, and the form beside the
  transcript already uses the same words for something else.
- **The task beside the transcript as the target of the link.** Both are seen at once on a wide
  screen, but on a phone the panel covers the words that were asked for.
- **Nothing in the panel when the words can't be shown.** Calmer, but the task would seem to have
  been written by hand.

## Consequences

- Opening such a task asks two services more, and their failure is seen in it.
- Should the rule of where a turn begins change, an address that was kept opens the meeting from the
  top.
