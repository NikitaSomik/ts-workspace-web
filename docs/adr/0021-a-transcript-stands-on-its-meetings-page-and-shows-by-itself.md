# 0021. A transcript stands on its meeting's page and shows by itself

- Status: accepted
- Date: 2026-12-30
- Implemented in: [#22](https://github.com/NikitaSomik/ts-workspace-web/pull/22)

## Context

Transcript turns the recording of a meeting into phrases, each with who said it and when, and
answers with the state of its work until they are there. By its measurements that takes about nine
seconds for a minute of sound, for each person apart, so the reader of a meeting that has just
ended waits for minutes. Its
[ADR 0007](https://github.com/NikitaSomik/py-transcript-service/blob/main/docs/adr/0007-a-transcript-is-read-by-a-member-who-may-view-the-workspace.md)
left the page to be reloaded by hand; our
[0003](0003-tanstack-query-holds-the-servers-answers-and-the-url-what-the-user-looks-at.md) allows
asking again where something is awaited, and names the transcript.

## Decision

- The transcript stands under the facts of the meeting, at the meeting's address. Everyone who sees
  the workspace reads it, which is Transcript's rule.
- While it is awaited and the tab is in view, the page asks again: after ten seconds at first, then
  after a tenth of the time already waited, once a minute at most. After an hour it stops and says
  to come back later; returning to the tab asks once more.
- Until Meet has handed the recording over, Meet is asked about the meeting; Transcript would answer
  `404` until then, the same as for a transcript that is not there.
- The phrases of one person in a row are one turn, with the time of the first; a pause of over 30
  seconds begins another. The time is counted from the start of the meeting.
- The page says that a computer wrote it, in which language, and whose sound was lost.
- The end-to-end tests run without Transcript. The screen tests play it with bodies of its
  generated types.

## Alternatives considered

- **A page or a tab of its own.** An address to send, for one more click between the meeting and
  what was said in it. Revisit when a transcript can be searched or linked to by a phrase.
- **Reloading by hand.** Nothing to build, but nobody knows when to do it.
- **Asking every ten seconds all along.** A short wait after a long meeting, at the cost of hundreds of
  requests that answer the same.
- **The time of day.** Easier to match with a chat, harder to tell where in the talk it was.
- **Every phrase in a line of its own.** What the service answers, but a sentence is often cut in the
  middle, and a page of short lines is hard to read.
- **Transcript in the end-to-end tests of CI.** It would check that nginx and the session reach
  Transcript, for one more service with its database and a model to download. Revisit when a change of
  Transcript breaks this page and no test sees it.

## Consequences

- A transcript shows up to a minute after it is ready.
- Someone who speaks for long without a pause gets one long paragraph.
- A failed transcript stays failed: Transcript has no way to try again.
