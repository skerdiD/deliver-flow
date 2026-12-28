// Registered once by the router, keeping transport modules independent of it.
let navigate: (to: string) => Promise<void> = async (to) => {
  window.location.assign(to);
};
export function registerNavigation(fn: typeof navigate) {
  navigate = fn;
}
export async function navigateTo(to: string) {
  await navigate(to);
}
