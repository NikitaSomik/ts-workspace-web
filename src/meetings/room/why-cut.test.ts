import { ConnectionError, DisconnectReason } from 'livekit-client';
import { expect, test } from 'vitest';
import { whyDisconnected, whyNotConnected } from './why-cut';

test.each([
  { why: 'a refused socket', error: ConnectionError.websocket('refused'), cut: 'not-let-in' },
  { why: 'a closed room', error: ConnectionError.notAllowed('no room', 404), cut: 'ended' },
  { why: 'an old token', error: ConnectionError.notAllowed('expired', 401), cut: 'not-connected' },
  { why: 'no server', error: ConnectionError.serverUnreachable('down'), cut: 'not-connected' },
  { why: 'silence', error: ConnectionError.timeout('waited'), cut: 'not-connected' },
  { why: 'anything else', error: new Error('unknown'), cut: 'not-connected' },
])('a call that does not begin because of $why is told as $cut', ({ error, cut }) => {
  expect(whyNotConnected(error)).toBe(cut);
});

test.each([
  { reason: DisconnectReason.ROOM_DELETED, cut: 'ended' },
  { reason: DisconnectReason.ROOM_CLOSED, cut: 'ended' },
  { reason: DisconnectReason.DUPLICATE_IDENTITY, cut: 'taken-over' },
  { reason: DisconnectReason.SIGNAL_CLOSE, cut: 'lost' },
  { reason: undefined, cut: 'lost' },
])('a call cut by LiveKit with $reason is told as $cut', ({ reason, cut }) => {
  expect(whyDisconnected(reason)).toBe(cut);
});
