import { ImageResponse } from "next/og";
import { site } from "@/content/site";

export const alt = site.title;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "flex-end",
        padding: 80,
        background: "linear-gradient(160deg, #86d6dc 0%, #0b7f8c 55%, #0a2e4d 100%)",
        color: "#fff",
      }}
    >
      <div style={{ fontSize: 112, fontWeight: 700, letterSpacing: -2 }}>{site.name}</div>
      <div style={{ fontSize: 40, marginTop: 12 }}>Hôtel et parc aquatique à Melbou, Béjaïa</div>
    </div>,
    size,
  );
}
