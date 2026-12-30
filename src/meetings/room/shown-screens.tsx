import { ScreenShareIcon, ScreenShareOffIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '#components/ui/button';
import type { ScreenProblem } from './line';

type ShownScreensProps = {
  others: { userId: string; who: string; screen: ReactNode }[];
  /** The user is told so instead of seeing it: a picture of the call would hold itself for ever. */
  isOwnShown: boolean;
};

/** The screens someone shows, whole, however small the letters on them get. */
export function ShownScreens({ others, isOwnShown }: ShownScreensProps) {
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 landscape:flex-row">
      {isOwnShown && (
        <p className="flex min-h-0 min-w-0 flex-1 items-center justify-center rounded-2xl bg-card p-4 text-center">
          You are showing your screen
        </p>
      )}
      {others.map(({ userId, who, screen }) => (
        <figure
          key={userId}
          aria-label={`Shown by ${who}`}
          className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-2xl bg-card"
        >
          <div className="min-h-0 flex-1">{screen}</div>
          <figcaption className="truncate px-4 py-2 text-muted-foreground">
            Shown by {who}
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

type ScreenButtonProps = {
  isOn: boolean;
  isDisabled: boolean;
  /** The id of the words that say why it is disabled. */
  reasonId: string | undefined;
  onTurn: (to: 'on' | 'off') => void;
};

export function ScreenButton({ isOn, isDisabled, reasonId, onTurn }: ScreenButtonProps) {
  return (
    <Button
      variant="outline"
      disabled={isDisabled}
      aria-describedby={reasonId}
      onClick={() => {
        onTurn(isOn ? 'off' : 'on');
      }}
    >
      {isOn ? <ScreenShareOffIcon /> : <ScreenShareIcon />}
      {isOn ? 'Stop showing' : 'Show screen'}
    </Button>
  );
}

export function screenAdvice(problem: ScreenProblem): string {
  switch (problem) {
    case 'not-given':
      return 'Nothing is shown. If you did choose a screen, allow your browser to record the screen in your computer’s settings, then try again.';
    case 'failed':
      return 'Your screen didn’t show. Try again.';
  }
}
