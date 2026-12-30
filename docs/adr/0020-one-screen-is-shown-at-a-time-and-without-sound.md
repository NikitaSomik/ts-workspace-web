# 0020. One screen is shown at a time, and without sound

- Status: accepted
- Date: 2026-12-30
- Implemented in: [#21](https://github.com/NikitaSomik/ts-workspace-web/pull/21)

## Context

People in a call want to look at one thing together. LiveKit's client already captures a screen
and publishes it, and Meet's token lets everyone in the call publish anything. Browsers capture
a screen on computers and, since iOS 27, on iPhones; Chrome and Firefox on Android do not. The
sound of a screen is captured only by Chrome, Edge and Opera on a computer. Meet records every
audio track of a recorded meeting as the words of its user
([Meet's 0005](https://github.com/NikitaSomik/go-meet-service/blob/main/docs/adr/0005-the-creator-may-record-a-meeting-and-meet-hands-the-recording-to-transcript.md)).

## Decision

- Everyone in the call may show their screen, viewers of the workspace included, as they may
  speak and turn a camera on.
- One screen at a time: while someone shows theirs, the others' button is disabled, with the
  reason beside it, and a screen chosen after another's has appeared is let go. The client alone
  keeps this rule. Two who begin at the same moment are both seen, side by side.
- Only the picture is captured. The recording has no part of a shown screen.
- The screen takes the main place, whole. The people stand in a column beside it, or in a row
  under it when the window is higher than wide.
- Whoever shows a screen reads that they do, instead of seeing it: a picture of the call would
  hold itself for ever.
- Where the browser cannot capture a screen there is no button; the others' screens are seen
  everywhere.
- A browser tells a choice given up and a computer that forbids the capture by the same error, so
  the page has the same words for both, with what to allow.

## Alternatives considered

- **Any number of screens.** No rule to explain, and each screen too small to read.
- **The newest screen takes the place of the last.** One user would end what another shows, and
  LiveKit gives that right only to the server.
- **The sound as well.** A video could be shown, in some browsers. Its words would be recorded
  and transcribed as said by whoever shows it, until Meet tells the tracks apart by their source.
- **Only those who may work on tasks.** A rule in the client alone is easily passed by, so Meet's
  token would have to carry it, for a harm nobody has seen.

## Consequences

- The rule of one is a courtesy, not a guarantee. Revisit when screens are shown over each other
  on purpose: Meet's token can forbid it.
- Revisit the sound when someone asks to show a video; Meet comes first.
- LiveKit's client asks for at most 1080p, so small letters of a larger screen are softened.
