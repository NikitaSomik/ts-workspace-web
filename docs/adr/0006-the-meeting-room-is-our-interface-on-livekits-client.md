# 0006. The meeting room is our interface on LiveKit's client, loaded on its own

- Status: proposed
- Date: YYYY-MM-DD
- Implemented in: —

## Context

Meet answers a join with what LiveKit needs. LiveKit offers a client library, React hooks and
ready-made components.

## Decision

- `livekit-client` with the hooks of `@livekit/components-react`; the screens are ours.
- The room is its own chunk, loaded when someone opens a meeting.
- Before joining, the user sees their camera, picks devices and reads whether the meeting is
  recorded.
- A refused microphone does not stop the user from joining. The page says how to allow it.
- The recording mark stays visible for the whole call and is also text, not only a colour.
- LiveKit's types stay in the room's folder.

## Alternatives considered

- **LiveKit's ready-made conference.** Working in a day, with a look and controls that are
  not ours, and no natural place for the recording notice.
- **`livekit-client` alone.** One dependency fewer, and we would write the track
  subscriptions the hooks already have.

## Consequences

- LiveKit knows only user ids. Names come from the workspace's members; someone who has left
  is shown as a former member.
- The room needs a test with fake media devices in a real browser.
