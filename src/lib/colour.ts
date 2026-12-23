// Single source of truth for turning a variant's stored colour into a swatch.
const NAMES: Record<string, string> = {
  black: "#000000", white: "#FFFFFF", red: "#FF0000", blue: "#0000FF", green: "#008000",
  brown: "#8B4513", gray: "#808080", grey: "#808080", navy: "#000080", navyblue: "#000080",
  beige: "#F5F5DC", pink: "#FFC0CB", gold: "#D4AF37", golden: "#D4AF37", silver: "#C0C0C0",
  yellow: "#FFFF00", orange: "#FFA500", purple: "#800080", violet: "#EE82EE", maroon: "#800000",
  olive: "#808000", teal: "#008080", cyan: "#00FFFF", magenta: "#FF00FF", lime: "#00FF00",
  indigo: "#4B0082", ivory: "#FFFFF0", cream: "#FFFDD0", offwhite: "#FAF9F6", khaki: "#C3B091",
  tan: "#D2B48C", coral: "#FF7F50", salmon: "#FA8072", turquoise: "#40E0D0", lavender: "#E6E6FA",
  crimson: "#DC143C", chocolate: "#7B3F00", charcoal: "#36454F", burgundy: "#800020",
  wine: "#722F37", mustard: "#E1AD01", peach: "#FFCBA4", mint: "#98FF98", skyblue: "#87CEEB",
  royalblue: "#4169E1", darkblue: "#00008B", lightblue: "#ADD8E6", darkgreen: "#006400",
  bottlegreen: "#006A4E", olivegreen: "#556B2F", darkgray: "#555555", darkgrey: "#555555",
  lightgray: "#D3D3D3", lightgrey: "#D3D3D3", rosegold: "#B76E79", camel: "#C19A6B",
  "কালো": "#000000", "সাদা": "#FFFFFF", "লাল": "#FF0000", "নীল": "#0000FF", "সবুজ": "#008000",
};

/** Returns #RRGGBB for a 3 or 6 digit HEX string, otherwise null. */
export function normaliseHex(value: string | null | undefined): string | null {
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value?.trim() ?? "");
  if (!match) return null;
  const digits = match[1].length === 3 ? [...match[1]].map(c => c + c).join("") : match[1];
  return `#${digits.toUpperCase()}`;
}

/** Saved HEX wins; otherwise the colour name (or a HEX typed as the name). Null means unknown. */
export function resolveColour(name: string | null | undefined, hex?: string | null): string | null {
  const key = (name ?? "").toLowerCase().replace(/[\s_-]+/g, "");
  return normaliseHex(hex) ?? normaliseHex(name) ?? NAMES[key] ?? null;
}

export type ColourOption = { name: string; value: string | null };

export function colourOptions(variants: ReadonlyArray<{ colour?: string | null; colourHex?: string | null }>): ColourOption[] {
  const names = [...new Set(variants.map(v => v.colour).filter((c): c is string => Boolean(c)))];
  return names.map(name => ({
    name,
    value: resolveColour(name, variants.find(v => v.colour === name && normaliseHex(v.colourHex))?.colourHex),
  }));
}
