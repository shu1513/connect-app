/**
 * The picture of the card a chat app makes from the address of "Become a host" (plans/108-become-a-host-page.md):
 * the page's promise and the name Connect on the site's cream, both in the middle so that they survive when an app
 * cuts the picture square. No photo of a person and no amount of money.
 *
 * Only plain English letters are drawn, so the drawing tool never asks an outside font service (see preview-picture.tsx).
 */
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { BECOME_CARD } from "./become-words";
import { PREVIEW_SIZE } from "./preview-words";
import { APP_NAME } from "@/lib/home/app-name";

const CREAM = "#fffbf7";
const ORANGE = "#c2410c";
const DARK = "#1c1917";

/** The picture as a JPEG. */
export async function drawBecomeCard(): Promise<Buffer> {
  const drawing = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", backgroundColor: CREAM, color: DARK }}>
        <div style={{ display: "flex" }}>
          <div style={{ width: 120, height: 120, borderRadius: "50%", backgroundColor: "#fdba74", border: `8px solid ${CREAM}` }} />
          <div style={{ width: 120, height: 120, borderRadius: "50%", backgroundColor: ORANGE, border: `8px solid ${CREAM}`, marginLeft: -32 }} />
        </div>
        <div style={{ marginTop: 30, maxWidth: 600, textAlign: "center", fontSize: 58, lineHeight: 1.15, fontWeight: 700 }}>{BECOME_CARD.picture}</div>
        <div style={{ marginTop: 26, fontSize: 40, color: ORANGE }}>{APP_NAME}</div>
      </div>
    ),
    PREVIEW_SIZE,
  );
  // The drawing tool makes a PNG; a JPEG of the same picture is a fraction of its size.
  return sharp(Buffer.from(await drawing.arrayBuffer())).jpeg({ quality: 85 }).toBuffer();
}
