import {
  RoomAudioRenderer,
  RoomContext,
  useAudioPlayback,
  useConnectionState,
  useLocalParticipant,
  useParticipants,
  VideoTrack,
} from '@livekit/components-react';
import {
  ConnectionState,
  ParticipantKind,
  Room,
  RoomEvent,
  Track,
  type DisconnectReason,
  type LocalTrack,
  type Participant as LiveKitParticipant,
} from 'livekit-client';
import { useEffect, useEffectEvent, useState } from 'react';
import { deviceProblemOf, type DeviceKind } from './devices';
import { whyDisconnected, whyNotConnected } from './why-cut';
import type {
  Call,
  Cut,
  Entry,
  LineProps,
  OwnDevice,
  OwnScreen,
  Participant,
  ScreenProblem,
} from './line';

const KINDS = ['microphone', 'camera'] as const;

const QUIET_SCREEN = { isChanging: false, problem: undefined };

type Failures = Partial<Record<DeviceKind, OwnDevice['problem']>>;

export default function LiveKitLine({ entry, onCut, children }: LineProps) {
  const [room] = useState(() => roomFor(entry));
  const [failures, setFailures] = useState<Failures>({});
  const [changing, setChanging] = useState(() => chosenOf(entry));
  const [screen, setScreen] = useState<Omit<OwnScreen, 'isOn'>>(QUIET_SCREEN);
  const cut = useEffectEvent(onCut);

  useEffect(() => {
    let isOver = false;
    const onDisconnected = (reason?: DisconnectReason) => {
      cut(whyDisconnected(reason));
    };
    const connect = async () => {
      const failure = await connectTo(room, entry);
      if (isOver) {
        return;
      }
      if (failure !== undefined) {
        cut(failure);
        return;
      }
      room.on(RoomEvent.Disconnected, onDisconnected);
      await Promise.all(
        chosenOf(entry).map(async (kind) => {
          const problem = await turnOn(room, kind);
          if (!isOver) {
            setFailures((before) => ({ ...before, [kind]: problem }));
            setChanging((before) => before.filter((other) => other !== kind));
          }
        }),
      );
    };
    void connect();
    return () => {
      isOver = true;
      room.off(RoomEvent.Disconnected, onDisconnected);
      void room.disconnect();
    };
  }, [room, entry]);

  const turn = async (kind: DeviceKind, to: 'on' | 'off') => {
    setChanging((before) => [...before, kind]);
    const problem = await (to === 'on' ? turnOn(room, kind) : turnOff(room, kind));
    setFailures((before) => ({ ...before, [kind]: problem }));
    setChanging((before) => before.filter((other) => other !== kind));
  };

  const turnScreen = async (to: 'on' | 'off') => {
    setScreen({ isChanging: true, problem: undefined });
    if (to === 'on') {
      const problem = await showScreen(room);
      setScreen({ isChanging: false, problem });
    } else {
      await hideScreen(room);
      setScreen(QUIET_SCREEN);
    }
  };

  return (
    <RoomContext.Provider value={room}>
      <RoomAudioRenderer />
      <Conversation
        failures={failures}
        changing={changing}
        onTurn={turn}
        screen={screen}
        onTurnScreen={turnScreen}
      >
        {children}
      </Conversation>
    </RoomContext.Provider>
  );
}

type ConversationProps = Pick<LineProps, 'children'> & {
  failures: Failures;
  changing: DeviceKind[];
  onTurn: (kind: DeviceKind, to: 'on' | 'off') => Promise<void>;
  screen: Omit<OwnScreen, 'isOn'>;
  onTurnScreen: (to: 'on' | 'off') => Promise<void>;
};

function Conversation({
  failures,
  changing,
  onTurn,
  screen,
  onTurnScreen,
  children,
}: ConversationProps) {
  const state = useConnectionState();
  const participants = useParticipants();
  const { isMicrophoneEnabled, isCameraEnabled, isScreenShareEnabled } = useLocalParticipant();
  const { canPlayAudio, startAudio } = useAudioPlayback();
  const deviceOf = (kind: DeviceKind, isOn: boolean): OwnDevice => ({
    isOn,
    isChanging: changing.includes(kind),
    problem: failures[kind],
  });

  return children({
    connection: connectionOf(state),
    participants: participants.filter(({ kind }) => kind === ParticipantKind.STANDARD).map(seen),
    devices: {
      microphone: deviceOf('microphone', isMicrophoneEnabled),
      camera: deviceOf('camera', isCameraEnabled),
    },
    turn: (kind, to) => {
      void onTurn(kind, to);
    },
    ownScreen: canShowScreen() ? { ...screen, isOn: isScreenShareEnabled } : undefined,
    turnScreen: (to) => {
      void onTurnScreen(to);
    },
    isSoundBlocked: !canPlayAudio,
    allowSound: () => {
      void startAudio();
    },
  });
}

function seen(participant: LiveKitParticipant): Participant {
  const publication = participant.getTrackPublication(Track.Source.Camera);
  const shown = participant.getTrackPublication(Track.Source.ScreenShare);
  return {
    userId: participant.identity,
    isSpeaking: participant.isSpeaking,
    isMuted: !participant.isMicrophoneEnabled,
    picture:
      publication !== undefined && participant.isCameraEnabled ? (
        <VideoTrack
          trackRef={{ participant, publication, source: Track.Source.Camera }}
          className={
            participant.isLocal ? 'size-full -scale-x-100 object-cover' : 'size-full object-cover'
          }
        />
      ) : undefined,
    screen:
      shown !== undefined && participant.isScreenShareEnabled && !participant.isLocal ? (
        <VideoTrack
          trackRef={{ participant, publication: shown, source: Track.Source.ScreenShare }}
          className="size-full object-contain"
        />
      ) : undefined,
  };
}

const canShowScreen = () =>
  'mediaDevices' in navigator && 'getDisplayMedia' in navigator.mediaDevices;

async function connectTo(room: Room, { url, token }: Entry): Promise<Cut | undefined> {
  try {
    await room.connect(url, token);
    return undefined;
  } catch (error) {
    return whyNotConnected(error);
  }
}

function connectionOf(state: ConnectionState): Call['connection'] {
  switch (state) {
    case ConnectionState.Connected:
      return 'connected';
    case ConnectionState.Reconnecting:
    case ConnectionState.SignalReconnecting:
      return 'reconnecting';
    case ConnectionState.Connecting:
    case ConnectionState.Disconnected:
      return 'connecting';
  }
}

const chosenOf = ({ devices }: Entry) => KINDS.filter((kind) => devices[kind].isOn);

/** A device turned on for the first time in the call is the one chosen before it, too. */
const roomFor = ({ devices: { microphone, camera } }: Entry) =>
  new Room({
    adaptiveStream: true,
    dynacast: true,
    audioCaptureDefaults:
      microphone.deviceId === undefined ? {} : { deviceId: microphone.deviceId },
    videoCaptureDefaults: camera.deviceId === undefined ? {} : { deviceId: camera.deviceId },
  });

const SOURCES = { microphone: Track.Source.Microphone, camera: Track.Source.Camera } as const;

async function turnOn(room: Room, kind: DeviceKind): Promise<OwnDevice['problem']> {
  const me = room.localParticipant;
  let tracks: LocalTrack[] = [];
  try {
    const published = me.getTrackPublication(SOURCES[kind]);
    if (published !== undefined) {
      await published.unmute();
      return undefined;
    }
    tracks = await me.createTracks({ [kind === 'camera' ? 'video' : 'audio']: true });
    // The browser may ask the user for long, and by the time they agree the call may be over.
    if (room.state === ConnectionState.Disconnected) {
      stop(tracks);
      return undefined;
    }
    await publishOrLetGo(room, tracks);
    return undefined;
  } catch (error) {
    stop(tracks);
    return deviceProblemOf(error);
  }
}

async function turnOff(room: Room, kind: DeviceKind): Promise<OwnDevice['problem']> {
  try {
    await room.localParticipant.getTrackPublication(SOURCES[kind])?.mute();
    return undefined;
  } catch (error) {
    return deviceProblemOf(error);
  }
}

async function showScreen(room: Room): Promise<ScreenProblem | undefined> {
  const me = room.localParticipant;
  let tracks: LocalTrack[] = [];
  try {
    // Without sound: Meet would record it as the words of whoever shows the screen.
    tracks = await me.createScreenTracks({
      audio: false,
      contentHint: 'detail',
      selfBrowserSurface: 'exclude',
    });
    // The user may choose for long. Without a connection it is not known who else shows a screen,
    // and the client would hold this one back to publish it later.
    if (room.state !== ConnectionState.Connected) {
      stop(tracks);
      return 'failed';
    }
    if (isAnotherShown(room)) {
      stop(tracks);
      return undefined;
    }
    await publishOrLetGo(room, tracks);
    // The client does not hear of a track that ends while it is being published.
    if (tracks.some((track) => track.mediaStreamTrack.readyState === 'ended')) {
      await hideScreen(room);
    }
    return undefined;
  } catch (error) {
    stop(tracks);
    return error instanceof DOMException && error.name === 'NotAllowedError'
      ? 'not-given'
      : 'failed';
  }
}

const isAnotherShown = (room: Room) =>
  [...room.remoteParticipants.values()].some((participant) => participant.isScreenShareEnabled);

async function hideScreen(room: Room) {
  const me = room.localParticipant;
  const track = me.getTrackPublication(Track.Source.ScreenShare)?.track;
  if (track !== undefined) {
    // First of all nobody is to see it any more, whatever becomes of the connection.
    track.stop();
    await me.unpublishTrack(track).catch(() => undefined);
  }
}

async function publishOrLetGo(room: Room, tracks: LocalTrack[]) {
  await Promise.all(tracks.map((track) => room.localParticipant.publishTrack(track)));
  // The client lets go of what is published when the call ends, but not of what still was on its way.
  if (room.state === ConnectionState.Disconnected) {
    stop(tracks);
  }
}

function stop(tracks: LocalTrack[]) {
  for (const track of tracks) {
    track.stop();
  }
}
