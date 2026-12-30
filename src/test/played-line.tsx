import { act } from '@testing-library/react';
import { useEffect, useState, type ReactNode } from 'react';
import {
  type Call,
  type Cut,
  type Entry,
  type LineProps,
  type Participant,
} from '../meetings/room/line';
import { LineContext } from '../meetings/room/line-context';

export const participantOf = (
  userId: string,
  facts: Partial<Omit<Participant, 'userId'>> = {},
): Participant => ({
  userId,
  isSpeaking: false,
  isMuted: false,
  picture: undefined,
  screen: undefined,
  ...facts,
});

/** Plays what carries the call; jsdom has no WebRTC. */
export class PlayedLine {
  /** What the page connected with, the latest last. */
  readonly entries: Entry[] = [];
  readonly turns: Parameters<Call['turn']>[] = [];
  readonly screenTurns: ('on' | 'off')[] = [];
  isConnected = false;
  isSoundAllowed = false;
  #redraw: ((call: Call) => void) | undefined;
  #cut: LineProps['onCut'] | undefined;
  #call: Call = {
    connection: 'connected',
    participants: [],
    devices: {
      microphone: { isOn: true, isChanging: false, problem: undefined },
      camera: { isOn: false, isChanging: false, problem: undefined },
    },
    turn: (...turn) => {
      this.turns.push(turn);
    },
    ownScreen: { isOn: false, isChanging: false, problem: undefined },
    turnScreen: (to) => {
      this.screenTurns.push(to);
    },
    isSoundBlocked: false,
    allowSound: () => {
      this.isSoundAllowed = true;
    },
  };

  constructor(participants: Participant[]) {
    this.#call = { ...this.#call, participants };
  }

  /** What happens in the call from now on. */
  show(changed: Partial<Call>) {
    this.#call = { ...this.#call, ...changed };
    act(() => {
      this.#redraw?.(this.#call);
    });
  }

  cut(why: Cut) {
    act(() => {
      this.#cut?.(why);
    });
  }

  around = (app: ReactNode) => (
    <LineContext.Provider value={this.#Line}>{app}</LineContext.Provider>
  );

  #Line = (props: LineProps) => <Carrier line={this} {...props} />;

  get call() {
    return this.#call;
  }

  connect(entry: Entry, redraw: (call: Call) => void) {
    this.entries.push(entry);
    this.isConnected = true;
    this.#redraw = redraw;
    return () => {
      this.isConnected = false;
      this.#redraw = undefined;
    };
  }

  tellOfCuts(onCut: LineProps['onCut']) {
    this.#cut = onCut;
  }
}

function Carrier({ line, entry, onCut, children }: LineProps & { line: PlayedLine }) {
  const [call, setCall] = useState(line.call);
  useEffect(() => {
    line.tellOfCuts(onCut);
  }, [line, onCut]);
  useEffect(() => line.connect(entry, setCall), [line, entry]);
  return children(call);
}
