import { monogram } from "../core/format.ts";

const palettes = [
  { bg: "#F0D9CB", fg: "#8A3F20" },
  { bg: "#DDE6D7", fg: "#3D5C45" },
  { bg: "#E4DCEA", fg: "#56406E" },
  { bg: "#E9E1D1", fg: "#6B552F" },
  { bg: "#DCE4EA", fg: "#34576B" },
  { bg: "#EADCD6", fg: "#793E38" },
];

function paletteFor(value: string) {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return palettes[hash % palettes.length];
}

export function TokenMark({
  symbol,
  size = 38,
}: {
  symbol: string;
  size?: number;
}) {
  const palette = paletteFor(symbol);
  return (
    <span
      className="token-mark"
      style={{
        width: size,
        height: size,
        background: palette.bg,
        color: palette.fg,
        fontSize: size * 0.42,
      }}
      aria-hidden="true"
    >
      {monogram(symbol)}
    </span>
  );
}
