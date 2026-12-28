import { useSyncExternalStore } from "react";
const subscribe = () => () => {};
// Prerendered forms must not collect input before React attaches handlers.
export function useApplicationReady() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
