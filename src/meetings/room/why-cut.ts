import { ConnectionError, ConnectionErrorReason, DisconnectReason } from 'livekit-client';
import type { Cut } from './line';

/**
 * A room with no place left refuses the socket, and a browser does not say why a socket was
 * refused; the client has asked the server the same over HTTP by then, and it did answer.
 */
export function whyNotConnected(error: unknown): Cut {
  if (!(error instanceof ConnectionError)) {
    return 'not-connected';
  }
  // The room was closed between Meet's answer and this.
  if (error.status === 404) {
    return 'ended';
  }
  return error.reason === ConnectionErrorReason.WebSocket ? 'not-let-in' : 'not-connected';
}

export function whyDisconnected(reason: DisconnectReason | undefined): Cut {
  if (reason === DisconnectReason.ROOM_DELETED || reason === DisconnectReason.ROOM_CLOSED) {
    return 'ended';
  }
  return reason === DisconnectReason.DUPLICATE_IDENTITY ? 'taken-over' : 'lost';
}
