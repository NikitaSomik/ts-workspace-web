import { createContext, createElement, useContext, type ComponentType } from 'react';
import type { LineProps } from './line';
import { LiveKitLoaded } from './livekit-loaded';

/** LiveKit's line; tests play another. */
export const LineContext = createContext<ComponentType<LineProps>>(LiveKitLoaded);

/**
 * What carries the call: connected while it is drawn, and when it goes away it hangs up and lets
 * the devices go.
 */
export function Line(props: LineProps) {
  return createElement(useContext(LineContext), props);
}
