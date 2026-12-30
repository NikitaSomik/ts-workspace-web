import { AudioLinesIcon, MicOffIcon } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId } from 'react';
import { Button } from '#components/ui/button';
import { ScrollArea, ScrollBar } from '#components/ui/scroll-area';
import { Message } from '../../ui/message';
import { PageTitle } from '../../ui/page-title';
import { PersonAvatar } from '../../ui/person-avatar';
import { memberName, membersQuery } from '../../workspaces/members';
import { whoInWords, type Names } from '../../workspaces/who';
import { EndMeetingButton } from '../end-meeting-button';
import type { Meeting } from '../meeting';
import { meetingInWords } from '../words';
import { deviceAdvice, DeviceButtons } from './device-buttons';
import type { Call, OwnDevice, Participant } from './line';
import { screenAdvice, ScreenButton, ShownScreens } from './shown-screens';

type CallScreenProps = {
  meeting: Meeting;
  /** Who is signed in. */
  userId: string;
  call: Call;
  onLeave: () => void;
};

/** The call takes the whole window and is dark in either theme, as pictures are seen best. */
export function CallScreen({ meeting, userId, call, onLeave }: CallScreenProps) {
  const { connection, participants, devices, ownScreen } = call;
  const namesOf = useNames(meeting.workspaceId, userId, participants);
  const isAlone = connection === 'connected' && participants.length === 1;
  const isOwnShown = ownScreen?.isOn === true;
  const others = participants
    .filter(({ screen }) => screen !== undefined)
    .map((participant) => ({
      userId: participant.userId,
      who: whoInWords(participant.userId, namesOf(participant)),
      screen: participant.screen,
    }));
  const [first] = others;
  const isAnyShown = isOwnShown || first !== undefined;
  const isWaiting = ownScreen !== undefined && !isOwnShown && first !== undefined;
  const waitingId = useId();

  return (
    <div
      data-call
      className="flex h-dvh flex-col gap-4 bg-background p-4 text-foreground scheme-dark"
    >
      <header className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <div className="min-w-0 [&_h1]:line-clamp-2">
          <PageTitle>{meetingInWords(meeting)}</PageTitle>
        </div>
        {meeting.recording !== undefined && (
          <p className="flex items-center gap-2 font-medium">
            <span aria-hidden="true" className="size-2.5 rounded-full bg-destructive" />
            Sound is recorded
          </p>
        )}
        <output className="text-muted-foreground">
          {connection === 'connecting' && 'Connecting…'}
          {connection === 'reconnecting' && 'The connection is lost. Reconnecting…'}
          {isOwnShown && <span className="sr-only">You are showing your screen. </span>}
          {first !== undefined && <span className="sr-only">{first.who} is showing a screen.</span>}
          {isAlone && 'Only you are here. Your team can join from Meetings.'}
        </output>
      </header>
      <div className="flex min-h-0 flex-1 flex-col gap-3 landscape:flex-row">
        {isAnyShown && <ShownScreens others={others} isOwnShown={isOwnShown} />}
        <ScrollArea
          className={
            isAnyShown ? 'h-36 shrink-0 landscape:h-auto landscape:w-56' : 'min-h-0 min-w-0 flex-1'
          }
        >
          <ul
            aria-label="In the call"
            className={
              isAnyShown
                ? 'grid auto-cols-[10rem] grid-flow-col gap-3 landscape:auto-cols-auto landscape:auto-rows-min landscape:grid-flow-row'
                : 'grid auto-rows-fr grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-3'
            }
          >
            {connection !== 'connecting' &&
              participants.map((participant) => (
                <Tile
                  key={participant.userId}
                  participant={participant}
                  names={namesOf(participant)}
                />
              ))}
          </ul>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
      <div className="flex flex-col gap-2 empty:hidden">
        {devices.microphone.problem !== undefined && (
          <Message>{deviceAdvice('microphone', devices.microphone.problem)}</Message>
        )}
        {devices.camera.problem !== undefined && (
          <Message>{deviceAdvice('camera', devices.camera.problem)}</Message>
        )}
        {ownScreen?.problem !== undefined && !isWaiting && (
          <Message>{screenAdvice(ownScreen.problem)}</Message>
        )}
        {isWaiting && (
          <p id={waitingId} className="text-center text-muted-foreground">
            {first.who} is showing a screen. You can show yours after it.
          </p>
        )}
        {call.isSoundBlocked && (
          <Message>
            <span>Your browser keeps the call silent.</span>
            <Button onClick={call.allowSound}>Turn sound on</Button>
          </Message>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <DeviceButtons
          devices={{
            microphone: turnable(devices.microphone, connection),
            camera: turnable(devices.camera, connection),
          }}
          onTurn={call.turn}
        />
        {ownScreen !== undefined && (
          <ScreenButton
            isOn={ownScreen.isOn}
            isDisabled={turnable(ownScreen, connection).isChanging || isWaiting}
            reasonId={isWaiting ? waitingId : undefined}
            onTurn={call.turnScreen}
          />
        )}
        <Button variant="secondary" onClick={onLeave}>
          Leave
        </Button>
        {meeting.creatorId === userId && <EndMeetingButton meeting={meeting} />}
      </div>
    </div>
  );
}

/** A device or a screen can always be turned off, also while the others may still hear the user. */
const turnable = (
  device: Pick<OwnDevice, 'isOn' | 'isChanging'>,
  connection: Call['connection'],
) => ({
  isOn: device.isOn,
  isChanging:
    device.isChanging ||
    connection === 'connecting' ||
    (connection === 'reconnecting' && !device.isOn),
});

/** The names of those in the call; whoever is not known may have joined the workspace since. */
function useNames(workspaceId: string, userId: string, participants: Participant[]) {
  const queryClient = useQueryClient();
  const { data: members, isFetching } = useQuery(membersQuery(workspaceId));
  const isKnown = (participant: Participant) =>
    memberName(participant.userId, members) !== undefined;
  const unknown = participants
    .filter((participant) => members !== undefined && !isKnown(participant))
    .map((participant) => participant.userId)
    .join();

  useEffect(() => {
    if (unknown !== '') {
      void queryClient.invalidateQueries({ queryKey: membersQuery(workspaceId).queryKey });
    }
  }, [queryClient, workspaceId, unknown]);

  return (participant: Participant): Names => ({
    userId,
    members: isFetching && !isKnown(participant) ? undefined : members,
  });
}

function Tile({ participant, names }: { participant: Participant; names: Names }) {
  const { userId, isSpeaking, isMuted, picture } = participant;

  return (
    <li
      className={
        isSpeaking
          ? 'relative flex min-h-36 items-center justify-center overflow-hidden rounded-2xl bg-card outline-3 -outline-offset-3 outline-primary'
          : 'relative flex min-h-36 items-center justify-center overflow-hidden rounded-2xl bg-card'
      }
    >
      {picture === undefined ? (
        <PersonAvatar name={memberName(userId, names.members)} size="large" />
      ) : (
        <div className="absolute inset-0">{picture}</div>
      )}
      <div className="absolute inset-x-2 bottom-2 flex">
        <span className="flex max-w-full items-center gap-1.5 rounded-lg bg-background/80 px-2 py-1">
          <span className="truncate">{whoInWords(userId, names)}</span>
          {isMuted && (
            <>
              <MicOffIcon className="size-4 shrink-0" />
              <span className="sr-only">Muted</span>
            </>
          )}
          {isSpeaking && (
            <>
              <AudioLinesIcon className="size-4 shrink-0" />
              <span className="sr-only">Speaking</span>
            </>
          )}
        </span>
      </div>
    </li>
  );
}
