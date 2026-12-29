/** Background colours for white text: every colour has at least 4.5:1 contrast. */
const TYPE_COLORS: Record<string, string> = {
  normal: "#77774d",
  fire: "#c84d0a",
  water: "#3472d8",
  electric: "#926e10",
  grass: "#368536",
  ice: "#377f87",
  fighting: "#b03a2e",
  poison: "#9b3fb5",
  ground: "#8c7038",
  flying: "#6372ae",
  psychic: "#cc3f70",
  bug: "#697d16",
  rock: "#837434",
  ghost: "#6b4f96",
  dragon: "#5a3fd9",
  dark: "#5c4a3d",
  steel: "#687586",
  fairy: "#a35f7c",
};

export function typeColor(type: string): string {
  return TYPE_COLORS[type] ?? "#68737f";
}

/**
 * A soft background in the colours of a Pokémon's types: the type colour mixed
 * into the surface (how much is `--type-tint`), so the text on it stays
 * readable. One type gives a flat colour, two types a diagonal gradient.
 * Undefined without types.
 */
export function typeBackground(types: readonly string[]): string | undefined {
  const tint = (type: string) =>
    `color-mix(in srgb, ${typeColor(type)} var(--type-tint), var(--surface))`;
  if (types.length === 0) return undefined;
  if (types.length === 1) return tint(types[0]);
  return `linear-gradient(135deg, ${tint(types[0])}, ${tint(types[1])})`;
}

type Rgb = [number, number, number];

function hexToRgb(hex: string): Rgb {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function mixWithWhite(color: Rgb, amount: number): Rgb {
  return color.map((channel) => Math.round(channel + (255 - channel) * amount)) as Rgb;
}

/** WCAG relative luminance, 0 (black) to 1 (white). */
export function luminance([red, green, blue]: Rgb): number {
  const [r, g, b] = [red, green, blue].map((channel) => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** More colourful, so dull type colours such as Dark and Normal still glow. */
function saturate(color: Rgb, amount: number): Rgb {
  const [r, g, b] = color.map((channel) => channel / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2;
  if (max === min) return color;
  const delta = max - min;
  const saturation =
    lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min);
  const hue =
    max === r
      ? ((g - b) / delta + (g < b ? 6 : 0)) / 6
      : max === g
        ? ((b - r) / delta + 2) / 6
        : ((r - g) / delta + 4) / 6;
  const boosted = Math.min(1, saturation + amount);
  const q =
    lightness < 0.5
      ? lightness * (1 + boosted)
      : lightness + boosted - lightness * boosted;
  const p = 2 * lightness - q;
  const channel = (offset: number) => {
    let t = hue + offset;
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [channel(1 / 3), channel(0), channel(-1 / 3)].map((value) =>
    Math.round(value * 255),
  ) as Rgb;
}

/** The type colour, lightened just enough to reach the given luminance. */
function lightenTo(color: Rgb, minLuminance: number): Rgb {
  let amount = 0.12;
  let result = mixWithWhite(color, amount);
  while (luminance(result) < minLuminance && amount < 0.9) {
    amount += 0.04;
    result = mixWithWhite(color, amount);
  }
  return result;
}

function mixWithBlack(color: Rgb, amount: number): Rgb {
  return color.map((channel) => Math.round(channel * (1 - amount))) as Rgb;
}

/** The type colour, darkened just enough to reach the given luminance (for light screens). */
function darkenTo(color: Rgb, maxLuminance: number): Rgb {
  let amount = 0;
  let result = color;
  while (luminance(result) > maxLuminance && amount < 0.95) {
    amount += 0.04;
    result = mixWithBlack(color, amount);
  }
  return result;
}

const css = ([r, g, b]: Rgb) => `rgb(${r} ${g} ${b})`;

/**
 * The colours of the HUD (glows, the hologram, buttons) for a Pokémon, as
 * custom properties for its window. The first type sets the main colour and the
 * second one the beam of light; one type gives both. The light shade is always
 * bright enough for dark text on it and for light text on the dark screen.
 * Undefined without types, so the default cyan stays.
 */
export function hudStyle(
  types: readonly string[],
): Record<string, string> | undefined {
  if (types.length === 0) return undefined;
  const first = saturate(hexToRgb(typeColor(types[0])), 0.18);
  const second = saturate(hexToRgb(typeColor(types[1] ?? types[0])), 0.18);
  const light = lightenTo(first, 0.3);
  return {
    "--hud": css(lightenTo(first, 0.2)),
    "--hud-light": css(light),
    "--hud-lighter": css(mixWithWhite(light, 0.45)),
    "--hud-2": css(lightenTo(second, 0.2)),
    "--hud-2-light": css(lightenTo(second, 0.3)),
    "--accent": css(light),
    "--selected": css(light),
    "--selected-text": "#020a12",
    // The set for the light theme (picked by the stylesheet): dark enough for white text on it.
    "--hud-lt": css(darkenTo(first, 0.22)),
    "--hud-light-lt": css(darkenTo(first, 0.14)),
    "--hud-lighter-lt": css(darkenTo(first, 0.08)),
    "--hud-2-lt": css(darkenTo(second, 0.22)),
    "--hud-2-light-lt": css(darkenTo(second, 0.14)),
    "--selected-lt": css(darkenTo(first, 0.17)),
    "--glow-lt": `color-mix(in srgb, ${css(darkenTo(first, 0.22))} 25%, transparent)`,
    "--glow": `color-mix(in srgb, ${css(lightenTo(first, 0.2))} 30%, transparent)`,
  };
}
