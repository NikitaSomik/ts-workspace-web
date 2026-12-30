# 0006. The meeting room is our interface on LiveKit's client, loaded on its own

- Status: accepted
- Date: 2026-12-29
- Implemented in: [#19](https://github.com/NikitaSomik/ts-workspace-web/pull/19)

## Context

Meet answers a join with what LiveKit needs. LiveKit offers a client library, React hooks and
ready-made components.

## Decision

- `livekit-client` with the hooks of `@livekit/components-react`; the screens are ours.
- The room is its own chunk, loaded when someone joins: it is larger than the
  application's own main chunk, and most who open a meeting's page only look at it.
- The call takes the place of the meeting's page at the same address, over the whole window.
  Leaving it, going to another page or closing the tab hangs up and lets the devices go.
- Before joining, the user sees their camera, picks devices and reads whether the meeting is
  recorded. The microphone is on and the camera off until they say otherwise. The microphone is
  opened only to ask for the permission and the names, and let go at once.
- A refused microphone does not stop the user from joining. The page says how to allow it.
- The recording mark stays visible for the whole call and is also text, not only a colour.
- LiveKit's types stay in `livekit-line.tsx` and `why-cut.ts` of `src/meetings/room/`, behind a
  component of ours, `Line`. The screens know what it tells them: who is there, the user's own
  devices, and why the call was cut. The tests of the screens play another line, as jsdom has no WebRTC.
- Meet's answer to a join, with LiveKit's token, is kept in the page's memory alone. A reload
  leads back to the devices.
- Each way out has its own words: the user left, the meeting was ended, its time is up, the user
  joined from elsewhere, the connection was lost.

## Alternatives considered

- **LiveKit's ready-made conference.** Working in a day, with a look and controls that are
  not ours, and no natural place for the recording notice.
- **`livekit-client` alone.** One dependency fewer, and we would write the track
  subscriptions the hooks already have.

## Consequences

- LiveKit knows only user ids. Names come from the workspace's members; someone who has left
  is shown as a former member.
- The room needs a test with fake media devices in a real browser:
  `e2e/being-in-a-call.spec.ts`, against a real Meet and LiveKit.
- LiveKit refuses the socket of whoever comes to a full room, and a browser does not tell why a
  socket was refused. So the page says that the call may be full, and how many it holds.
- That the time is up is worked out from the meeting's start, end and limit: LiveKit says only
  that the room was closed.
- Showing a screen, a chat and guests are not here.
  *Extended on 2026-12-30, in [#21](https://github.com/NikitaSomik/ts-workspace-web/pull/21):* a screen is shown now, as
  [0020](0020-one-screen-is-shown-at-a-time-and-without-sound.md) says.
