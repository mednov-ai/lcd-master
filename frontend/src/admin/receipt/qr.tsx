import qrcode from 'qrcode-generator';

/** Error correction "M": survives a crumpled receipt and keeps the code small. */
const LEVEL = 'M';
/** Quiet zone around the code in modules, as scanners expect. */
const MARGIN = 2;

/** QR code of [text] as SVG squares; scales with the CSS size of the box. */
export function QrCode({ text, label }: { text: string; label: string }) {
  const code = qrcode(0, LEVEL);
  code.addData(text);
  code.make();
  const count = code.getModuleCount();
  const size = count + MARGIN * 2;
  let path = '';
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (code.isDark(row, col)) path += `M${col + MARGIN} ${row + MARGIN}h1v1h-1z`;
    }
  }
  return (
    <svg
      className="qr"
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
    >
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  );
}
