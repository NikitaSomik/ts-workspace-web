import type { LineProps } from './line';
import { LoadedLine } from './loaded-line';

const load = () => import('./livekit-line');

/** LiveKit's client is larger than the rest of the page, so it comes in a chunk of its own. */
export function LiveKitLoaded(props: LineProps) {
  return <LoadedLine load={load} {...props} />;
}
