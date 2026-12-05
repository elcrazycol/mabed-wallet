import { QRCodeSVG } from "qrcode.react";

export function QRCodeView({ value, size = 216 }: { value: string; size?: number }) {
  return (
    <div className="qr">
      <QRCodeSVG
        value={value}
        size={size}
        level="M"
        marginSize={2}
        bgColor="#FFFFFF"
        fgColor="#1E1B16"
      />
    </div>
  );
}
