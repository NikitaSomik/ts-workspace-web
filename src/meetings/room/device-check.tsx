import { useEffect, useRef, type Dispatch, type SetStateAction } from 'react';
import { SelectField } from '../../ui/select-field';
import { deviceAdvice, DeviceButtons } from './device-buttons';
import { useOpenedDevice, type DeviceChoices, type DeviceKind, type NamedDevice } from './devices';

type DeviceCheckProps = {
  choices: DeviceChoices;
  onChange: Dispatch<SetStateAction<DeviceChoices>>;
};

/** What the user joins with: seen and chosen before anyone else sees or hears it. */
export function DeviceCheck({ choices, onChange }: DeviceCheckProps) {
  const change = (kind: DeviceKind, changed: Partial<DeviceChoices[DeviceKind]>) => {
    onChange((before) => ({ ...before, [kind]: { ...before[kind], ...changed } }));
  };
  const microphone = useOpenedDevice('microphone', choices.microphone, {
    onFailed: () => {
      change('microphone', { isOn: false });
    },
    onGone: () => {
      change('microphone', { deviceId: undefined });
    },
  });
  const camera = useOpenedDevice('camera', choices.camera, {
    onFailed: () => {
      change('camera', { isOn: false });
    },
    onGone: () => {
      change('camera', { deviceId: undefined });
    },
  });

  return (
    <div className="flex max-w-md flex-col gap-3">
      <div className="flex aspect-video items-center justify-center overflow-hidden rounded-2xl bg-muted text-muted-foreground">
        {camera.stream === undefined ? (
          <p>{choices.camera.isOn ? 'Starting your camera…' : 'Your camera is off'}</p>
        ) : (
          <OwnPicture stream={camera.stream} />
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <DeviceButtons
          devices={choices}
          onTurn={(kind, to) => {
            change(kind, { isOn: to === 'on' });
          }}
        />
      </div>
      <output className="flex flex-col gap-2 empty:hidden">
        {microphone.problem !== undefined && (
          <p>{deviceAdvice('microphone', microphone.problem)} You can join without it.</p>
        )}
        {camera.problem !== undefined && (
          <p>{deviceAdvice('camera', camera.problem)} You can join without it.</p>
        )}
      </output>
      <DeviceSelect
        label="Microphone"
        devices={microphone.devices}
        chosenId={choices.microphone.deviceId ?? microphone.openedId}
        onChoose={(deviceId) => {
          change('microphone', { deviceId });
        }}
      />
      <DeviceSelect
        label="Camera"
        devices={camera.devices}
        chosenId={choices.camera.deviceId ?? camera.openedId}
        onChoose={(deviceId) => {
          change('camera', { deviceId });
        }}
      />
    </div>
  );
}

function OwnPicture({ stream }: { stream: MediaStream }) {
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const shown = video.current;
    if (shown === null) {
      return;
    }
    shown.srcObject = stream;
    return () => {
      shown.srcObject = null;
    };
  }, [stream]);

  return (
    <video
      ref={video}
      aria-label="Your camera"
      autoPlay
      muted
      playsInline
      className="size-full -scale-x-100 object-cover"
    />
  );
}

type DeviceSelectProps = {
  label: string;
  devices: NamedDevice[];
  chosenId: string | undefined;
  onChoose: (deviceId: string) => void;
};

/** Nothing to choose from while there are not two of them. */
function DeviceSelect({ label, devices, chosenId, onChoose }: DeviceSelectProps) {
  const [first, ...others] = devices;
  if (first === undefined || others.length === 0) {
    return null;
  }
  return (
    <SelectField
      label={label}
      name={label.toLowerCase()}
      options={devices.map(({ id, name }) => ({ value: id, label: name }))}
      value={chosenId ?? first.id}
      onChange={onChoose}
      hint={undefined}
    />
  );
}
