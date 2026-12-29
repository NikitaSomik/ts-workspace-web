import { onTestFinished } from 'vitest';

type Kind = 'audioinput' | 'videoinput';

export const deviceOf = (kind: Kind, deviceId: string, label: string): MediaDeviceInfo => ({
  kind,
  deviceId,
  label,
  groupId: '',
  toJSON: () => ({}),
});

const refusal = (name: string) => new DOMException('Refused', name);

/** The one device that will do, when the page has named it. */
function exactIdOf(what: MediaStreamConstraints[keyof MediaStreamConstraints]) {
  if (typeof what !== 'object' || !('deviceId' in what) || typeof what.deviceId !== 'object') {
    return undefined;
  }
  return 'exact' in what.deviceId ? what.deviceId.exact : undefined;
}

/** The browser's microphones and cameras; jsdom has none. */
export class PlayedDevices {
  devices = [
    deviceOf('audioinput', 'desk', 'Desk microphone'),
    deviceOf('audioinput', 'headset', 'Headset'),
    deviceOf('videoinput', 'built-in', 'Built-in camera'),
  ];
  /** The devices the browser gives when it is to choose. */
  usual = { audio: 'desk', video: 'built-in' };
  /** Why the browser does not give a device, by the name of its error. */
  readonly refusals: { audio?: string; video?: string } = {};
  /** What the page asked the browser for. */
  readonly asked: MediaStreamConstraints[] = [];
  /** How many tracks it was given and has not stopped. */
  running = 0;

  getUserMedia = (what: MediaStreamConstraints) => {
    this.asked.push(what);
    const kind = what.video === undefined ? 'audio' : 'video';
    const refused = this.refusals[kind];
    if (refused !== undefined) {
      return Promise.reject(refusal(refused));
    }
    const exactId = exactIdOf(what[kind]);
    const given = this.devices.find(
      (device) =>
        device.kind === `${kind}input` && device.deviceId === (exactId ?? this.usual[kind]),
    );
    if (given === undefined) {
      const reason = exactId === undefined ? 'NotFoundError' : 'OverconstrainedError';
      return Promise.reject(refusal(reason));
    }
    return Promise.resolve(this.#stream(given.deviceId));
  };

  enumerateDevices = () => Promise.resolve(this.devices);

  #stream(deviceId: string) {
    this.running += 1;
    let isRunning = true;
    const track = {
      getSettings: () => ({ deviceId }),
      stop: () => {
        this.running -= isRunning ? 1 : 0;
        isRunning = false;
      },
    };
    return { getTracks: () => [track] };
  }
}

export function playDevices(): PlayedDevices {
  const played = new PlayedDevices();
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: played });
  onTestFinished(() => {
    Reflect.deleteProperty(navigator, 'mediaDevices');
  });
  return played;
}
