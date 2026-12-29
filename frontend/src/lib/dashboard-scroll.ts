export function preserveDashboardScroll(state: unknown) {
  return (
    typeof state === "object" &&
    state !== null &&
    "preserveDashboardScroll" in state &&
    state.preserveDashboardScroll === true
  );
}
