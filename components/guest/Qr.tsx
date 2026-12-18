import QRCode from "qrcode";

/** QR code rendered on the server as an inline SVG: no client JavaScript, scales to its box. */
export async function Qr({ value, label }: { value: string; label: string }) {
  const svg = await QRCode.toString(value, {
    type: "svg",
    margin: 0,
    errorCorrectionLevel: "M",
    color: { dark: "#04121f", light: "#ffffff" },
  });
  return (
    <div
      role="img"
      aria-label={label}
      className="mx-auto aspect-square w-full max-w-[16rem] bg-white p-3 [&>svg]:block [&>svg]:size-full"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
