import { useEffect, useEffectEvent, useState } from 'react';

export type DeviceKind = 'microphone' | 'camera';

export type DeviceChoice = {
  isOn: boolean;
  /** Missing when the browser is to choose. */
  deviceId: string | undefined;
};

export type DeviceChoices = Record<DeviceKind, DeviceChoice>;

/** Why a device does not work: refused by the user or the browser, not there, or anything else. */
export type DeviceProblem = 'blocked' | 'missing' | 'failed';

export type NamedDevice = { id: string; name: string };

export function deviceProblemOf(error: unknown): DeviceProblem {
  const name = error instanceof DOMException ? error.name : '';
  if (['NotAllowedError', 'SecurityError'].includes(name)) {
    return 'blocked';
  }
  return ['NotFoundError', 'OverconstrainedError'].includes(name) ? 'missing' : 'failed';
}

type OpenedDevice = {
  /** What the device gives while it is held. */
  stream: MediaStream | undefined;
  /** The one that was opened, chosen by the user or by the browser. */
  openedId: string | undefined;
  /** The devices of the kind; none until the user has let the page use one. */
  devices: NamedDevice[];
  problem: DeviceProblem | undefined;
};

const NOTHING_OPENED: OpenedDevice = {
  stream: undefined,
  openedId: undefined,
  devices: [],
  problem: undefined,
};

/**
 * Opens the device while it is on. The camera is held for its picture; the microphone is let go at
 * once, as it was asked for only to have the user's permission and the names to choose from. One
 * that does not open is reported, for the user's choice to say what is true: that it is off. When
 * the chosen one is gone, the choice is the browser's again.
 */
export function useOpenedDevice(
  kind: DeviceKind,
  { isOn, deviceId }: DeviceChoice,
  { onFailed, onGone }: { onFailed: () => void; onGone: () => void },
): OpenedDevice {
  const [opened, setOpened] = useState(NOTHING_OPENED);
  const reportFailed = useEffectEvent(onFailed);
  const reportGone = useEffectEvent(onGone);

  useEffect(() => {
    if (!isOn) {
      return () => {
        setOpened((before) => ({ ...before, problem: undefined }));
      };
    }
    let isOver = false;
    let held: MediaStream | undefined;
    const open = async () => {
      try {
        held = await askFor(kind, deviceId);
        const devices = isOver ? [] : await devicesOf(kind);
        if (isOver || kind === 'microphone') {
          letGo(held);
        }
        if (!isOver) {
          setOpened({
            stream: kind === 'camera' ? held : undefined,
            openedId: held.getTracks()[0]?.getSettings().deviceId,
            devices,
            problem: undefined,
          });
        }
      } catch (error) {
        letGo(held);
        if (isOver) {
          return;
        }
        const problem = deviceProblemOf(error);
        if (problem === 'missing' && deviceId !== undefined) {
          reportGone();
          return;
        }
        setOpened((before) => ({
          ...before,
          devices: problem === 'missing' ? [] : before.devices,
          problem,
        }));
        reportFailed();
      }
    };
    void open();
    return () => {
      isOver = true;
      letGo(held);
      setOpened((before) => ({ ...before, stream: undefined }));
    };
  }, [kind, isOn, deviceId]);

  return opened;
}

async function askFor(kind: DeviceKind, deviceId: string | undefined): Promise<MediaStream> {
  const which = deviceId === undefined ? true : { deviceId: { exact: deviceId } };
  // A page that is not served securely has no devices at all.
  if (!('mediaDevices' in navigator)) {
    throw new DOMException('This page may not use devices', 'NotAllowedError');
  }
  return navigator.mediaDevices.getUserMedia(
    kind === 'camera' ? { video: which } : { audio: which },
  );
}

async function devicesOf(kind: DeviceKind): Promise<NamedDevice[]> {
  const wanted = kind === 'camera' ? 'videoinput' : 'audioinput';
  const all = await navigator.mediaDevices.enumerateDevices();
  return all
    .filter((device) => device.kind === wanted && device.label !== '')
    .map(({ deviceId, label }) => ({ id: deviceId, name: label }));
}

function letGo(stream: MediaStream | undefined) {
  for (const track of stream?.getTracks() ?? []) {
    track.stop();
  }
}
