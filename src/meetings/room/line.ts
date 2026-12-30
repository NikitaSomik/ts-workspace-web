import type { ReactNode } from 'react';
import type { DeviceChoices, DeviceKind, DeviceProblem } from './devices';

/** What Meet lets the user into the call with. It is kept in the page's memory alone. */
export type Access = { url: string; token: string };

export type Entry = Access & { devices: DeviceChoices };

/** Why the call is over for the user without them leaving it. */
export type Cut =
  | 'ended'
  /** The user has joined from another tab or device. */
  | 'taken-over'
  | 'lost'
  /** The server is there, and does not let them in: most often there is no place left. */
  | 'not-let-in'
  | 'not-connected'
  /** The code of the call did not come. */
  | 'not-loaded';

export type Participant = {
  userId: string;
  isSpeaking: boolean;
  isMuted: boolean;
  /** Missing while the camera is off. */
  picture: ReactNode | undefined;
  /** Missing while they show none; the user's own is told by `ownScreen`. */
  screen: ReactNode | undefined;
};

/**
 * Why the user's screen is not shown. `not-given` is for a choice given up and for a computer that
 * forbids it alike: browsers tell both by the same error.
 */
export type ScreenProblem = 'not-given' | 'failed';

export type OwnScreen = {
  isOn: boolean;
  isChanging: boolean;
  problem: ScreenProblem | undefined;
};

export type OwnDevice = {
  isOn: boolean;
  isChanging: boolean;
  problem: DeviceProblem | undefined;
};

export type Call = {
  connection: 'connecting' | 'connected' | 'reconnecting';
  /** The user first. */
  participants: Participant[];
  devices: Record<DeviceKind, OwnDevice>;
  turn: (kind: DeviceKind, to: 'on' | 'off') => void;
  /** Missing where the browser cannot show a screen. */
  ownScreen: OwnScreen | undefined;
  turnScreen: (to: 'on' | 'off') => void;
  /** The browser plays no sound until the user presses something. */
  isSoundBlocked: boolean;
  allowSound: () => void;
};

export type LineProps = {
  entry: Entry;
  onCut: (why: Cut) => void;
  children: (call: Call) => ReactNode;
};
