import { Button } from '#components/ui/button';
import { Message } from './message';

type NotAnsweringProps = { onRetry: () => void; isRetrying?: boolean };

/** Stands where an answer of the server would have been. */
export function NotAnswering({ onRetry, isRetrying = false }: NotAnsweringProps) {
  return (
    <Message>
      <span>Workspace isn’t answering.</span>
      <Button variant="outline" disabled={isRetrying} onClick={onRetry}>
        {isRetrying ? 'Trying…' : 'Try again'}
      </Button>
    </Message>
  );
}
