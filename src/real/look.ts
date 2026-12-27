// REAL LOOK — the switch between how the game looks today and the lifelike version. Press B in the preview.
export const realLook = { on: true, listeners: [] as ((on: boolean) => void)[] };
export function setRealLook(on: boolean): void {
  if (realLook.on === on) return;
  realLook.on = on;
  for (const f of realLook.listeners) f(on);
}
