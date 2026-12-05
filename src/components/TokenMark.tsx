import { monogram } from "../core/format.ts";

const palettes: [string, string][] = [
  ["#1668ff", "#64c8ff"],
  ["#0f9f6e", "#4ade80"],
  ["#7c3aed", "#c084fc"],
  ["#e11d48", "#fb7185"],
  ["#ea580c", "#fdba74"],
  ["#0891b2", "#22d3ee"],
];

function paletteFor(value: string): [string, string] {
  if (value.toUpperCase() === "MBD") return palettes[0];
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return palettes[hash % palettes.length];
}

export function TokenMark({
  symbol,
  size = 44,
}: {
  symbol: string;
  size?: number;
}) {
  const [from, to] = paletteFor(symbol);
  return (
    <span
      className="token-mark"
      style={{
        width: size,
        height: size,
        background: `linear-gradient(135deg, ${from}, ${to})`,
        fontSize: size * 0.4,
      }}
      aria-hidden="true"
    >
      {monogram(symbol)}
    </span>
  );
}
