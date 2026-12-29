const HUD_VARIABLES = [
  "--hud",
  "--hud-light",
  "--hud-lighter",
  "--hud-2",
  "--hud-2-light",
  "--accent",
  "--selected",
  "--selected-text",
  "--glow",
];

/**
 * The HUD colours that apply to an element, for a panel that is drawn outside
 * its window (in a portal) and so does not inherit them. Empty when the
 * element is not inside the detail window: such a panel keeps the site's colours.
 */
export function readHudColors(from: HTMLElement | null): Record<string, string> {
  if (!from || !from.closest(".dex-device")) return {};
  const computed = getComputedStyle(from);
  const colors: Record<string, string> = {};
  for (const name of HUD_VARIABLES) {
    const value = computed.getPropertyValue(name).trim();
    if (value) colors[name] = value;
  }
  return colors;
}
