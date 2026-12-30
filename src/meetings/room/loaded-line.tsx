import { createElement, useEffect, useEffectEvent, useState, type ComponentType } from 'react';
import type { Call, Entry, LineProps } from './line';

type LoadedLineProps = LineProps & {
  load: () => Promise<{ default: ComponentType<LineProps> }>;
};

/** A line whose code comes when it is needed; until then the call is connecting. */
export function LoadedLine({ load, ...props }: LoadedLineProps) {
  const [Carrier, setCarrier] = useState<ComponentType<LineProps>>();
  const cut = useEffectEvent(props.onCut);

  useEffect(() => {
    let isOver = false;
    const start = async () => {
      try {
        const loaded = await load();
        if (!isOver) {
          setCarrier(() => loaded.default);
        }
      } catch {
        if (!isOver) {
          cut('not-loaded');
        }
      }
    };
    void start();
    return () => {
      isOver = true;
    };
  }, [load]);

  return Carrier === undefined
    ? props.children(connecting(props.entry))
    : createElement(Carrier, props);
}

const connecting = ({ devices }: Entry): Call => ({
  connection: 'connecting',
  participants: [],
  devices: {
    microphone: { isOn: devices.microphone.isOn, isChanging: true, problem: undefined },
    camera: { isOn: devices.camera.isOn, isChanging: true, problem: undefined },
  },
  turn: () => undefined,
  ownScreen: undefined,
  turnScreen: () => undefined,
  isSoundBlocked: false,
  allowSound: () => undefined,
});
