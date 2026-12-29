import { MicIcon, MicOffIcon, VideoIcon, VideoOffIcon } from 'lucide-react';
import { Button } from '#components/ui/button';
import type { DeviceKind, DeviceProblem } from './devices';

type DeviceButtonsProps = {
  devices: Record<DeviceKind, { isOn: boolean; isChanging?: boolean }>;
  onTurn: (kind: DeviceKind, to: 'on' | 'off') => void;
};

/** The user's own microphone and camera; each button says what pressing it does. */
export function DeviceButtons({ devices: { microphone, camera }, onTurn }: DeviceButtonsProps) {
  return (
    <>
      <Button
        variant="outline"
        disabled={microphone.isChanging}
        onClick={() => {
          onTurn('microphone', microphone.isOn ? 'off' : 'on');
        }}
      >
        {microphone.isOn ? <MicIcon /> : <MicOffIcon />}
        {microphone.isOn ? 'Mute' : 'Unmute'}
      </Button>
      <Button
        variant="outline"
        disabled={camera.isChanging}
        onClick={() => {
          onTurn('camera', camera.isOn ? 'off' : 'on');
        }}
      >
        {camera.isOn ? <VideoIcon /> : <VideoOffIcon />}
        {camera.isOn ? 'Turn camera off' : 'Turn camera on'}
      </Button>
    </>
  );
}

const DEVICE_NAMES: Record<DeviceKind, string> = { microphone: 'microphone', camera: 'camera' };

/** What is wrong with a device and what to do about it. */
export function deviceAdvice(kind: DeviceKind, problem: DeviceProblem): string {
  const device = DEVICE_NAMES[kind];
  switch (problem) {
    case 'blocked':
      return `Your browser blocks the ${device}. Allow it in the site’s settings, next to the address, then turn it on again.`;
    case 'missing':
      return `No ${device} was found. Connect one, then turn it on again.`;
    case 'failed':
      return `The ${device} didn’t start. Another app may be using it.`;
  }
}
