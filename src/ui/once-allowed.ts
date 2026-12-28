import { useState } from 'react';

/** A right taken away while the user types in a form does not take what they typed with it. */
export function useOnceAllowed(isAllowed: boolean): boolean {
  const [wasAllowed, setWasAllowed] = useState(isAllowed);
  if (isAllowed && !wasAllowed) {
    setWasAllowed(true);
  }
  return wasAllowed;
}
