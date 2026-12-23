import { resolveColour } from "@/lib/colour";

export function Swatch({ name, hex }: { name: string; hex?: string | null }) {
  const value = resolveColour(name, hex);
  return <i className={value ? "swatch" : "swatch swatch-unknown"} style={value ? { backgroundColor: value } : undefined} title={name} aria-hidden="true" />;
}
