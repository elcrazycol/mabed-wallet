import { useMemo } from "react";
import qrcode from "qrcode-generator";

const FG = "#0A1B3D";
const MARGIN = 2;

export function QRCodeView({
  value,
  size = 216,
  logo = true,
  className = "",
}: {
  value: string;
  size?: number;
  logo?: boolean;
  className?: string;
}) {
  const qr = useMemo(() => {
    const code = qrcode(0, "H");
    code.addData(value);
    code.make();
    return code;
  }, [value]);

  const count = qr.getModuleCount();
  const total = count + MARGIN * 2;
  const center = MARGIN + count / 2;
  const cover = Math.min(6.6, Math.max(4.8, count * 0.17));
  const logoStart = center - cover / 2;

  const finders = [
    [0, 0],
    [0, count - 7],
    [count - 7, 0],
  ] as const;

  const inFinder = (row: number, col: number) =>
    finders.some(
      ([fr, fc]) => row >= fr && row < fr + 7 && col >= fc && col < fc + 7,
    );

  const inLogo = (row: number, col: number) => {
    if (!logo) return false;
    const x = MARGIN + col + 0.5;
    const y = MARGIN + row + 0.5;
    const reach = cover / 2 + 0.55;
    return Math.abs(x - center) <= reach && Math.abs(y - center) <= reach;
  };

  const cells: React.ReactNode[] = [];
  for (let row = 0; row < count; row += 1) {
    for (let col = 0; col < count; col += 1) {
      if (!qr.isDark(row, col) || inFinder(row, col) || inLogo(row, col)) {
        continue;
      }
      cells.push(
        <rect
          key={`${row}-${col}`}
          x={MARGIN + col}
          y={MARGIN + row}
          width={1}
          height={1}
          rx={0.3}
          fill={FG}
        />,
      );
    }
  }

  return (
    <div className={`qr ${className}`}>
      <svg
        viewBox={`0 0 ${total} ${total}`}
        width={size}
        height={size}
        role="img"
        aria-label="QR"
        shapeRendering="geometricPrecision"
      >
      <rect width={total} height={total} fill="#ffffff" />

      {cells}

      {finders.map(([fr, fc]) => (
        <g key={`f-${fr}-${fc}`}>
          <rect
            x={MARGIN + fc + 0.5}
            y={MARGIN + fr + 0.5}
            width={6}
            height={6}
            rx={1.6}
            fill="none"
            stroke={FG}
            strokeWidth={1}
          />
          <rect
            x={MARGIN + fc + 2}
            y={MARGIN + fr + 2}
            width={3}
            height={3}
            rx={0.9}
            fill={FG}
          />
        </g>
      ))}

      {logo ? (
        <g>
          <rect
            x={logoStart - 0.5}
            y={logoStart - 0.5}
            width={cover + 1}
            height={cover + 1}
            rx={1.25}
            fill="#ffffff"
            stroke="#E9F0F9"
            strokeWidth={0.06}
          />
          <image
            href="/mbd-logo.png"
            x={logoStart}
            y={logoStart}
            width={cover}
            height={cover}
            preserveAspectRatio="xMidYMid meet"
          />
        </g>
      ) : null}
      </svg>
    </div>
  );
}
