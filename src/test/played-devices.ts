import { onTestFinished } from 'vitest';

type Kind = 'audioinput' | 'videoinput';

const deviceOf = (kind: Kind, deviceId: string, label: string): MediaDeviceInfo => ({
  kind,
  deviceId,
  label,
  groupId: '',
  toJSON: () => ({}),
});

const refusal = (name: string) => new DOMException('Refused', name);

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
    const refused = what.video === undefined ? this.refusals.audio : this.refusals.video;
    return refused === undefined
      ? Promise.resolve(this.#stream(what.video !== undefined))
      : Promise.reject(refusal(refused));
  };

  enumerateDevices = () => Promise.resolve(this.devices);

  #stream(isCamera: boolean) {
    this.running += 1;
    let isRunning = true;
    const track = {
      getSettings: () => ({ deviceId: isCamera ? this.usual.video : this.usual.audio }),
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
