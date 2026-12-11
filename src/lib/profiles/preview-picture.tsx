/**
 * The picture of a host's card (plans/71-link-preview.md, choices D to I): her round photo or her letter, her
 * confirmed account, her typed name, her price and "Book a video call with Maya.", centred on the site's
 * cream, with a small "Connect" in the corner. Drawn afresh each time; nothing here keeps a copy.
 *
 * Only ever hand it lines from `previewLines`. For a character its one built-in font lacks, the drawing tool
 * asks Google's font service, and for an emoji a public file server; no option switches that off.
 */
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { PREVIEW_SIZE, type PreviewLines } from "./preview-words";
import { APP_NAME } from "@/lib/home/app-name";

const CREAM = "#fffbf7";
const ORANGE = "#c2410c";
const DARK = "#1c1917";
const SOFT = "#57534e";
const CIRCLE = 190;
/** A long account name or typed name stays one line and is cut with "…" (choice I). */
const oneLine = { display: "block", maxWidth: 1080, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } as const;

/** The picture as a JPEG. `photo`: Connect's own copy of her photo, as `photoFor` handed it out, or null for the letter. */
export async function drawPreview(lines: PreviewLines, photo: Buffer | null): Promise<Buffer> {
  const drawing = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", backgroundColor: CREAM, color: DARK }}>
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- drawn into a picture, never sent to a browser
          <img src={`data:image/jpeg;base64,${photo.toString("base64")}`} width={CIRCLE} height={CIRCLE} style={{ borderRadius: "50%", objectFit: "cover" }} />
        ) : (
          <div style={{ width: CIRCLE, height: CIRCLE, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: "50%", backgroundColor: "#ffedd5", color: "#9a3412", fontSize: 96 }}>
            {lines.letter}
          </div>
        )}
        {lines.main && <div style={{ ...oneLine, marginTop: 28, fontSize: 60 }}>{lines.main}</div>}
        {lines.below && <div style={{ ...oneLine, fontSize: 38, color: SOFT }}>{lines.below}</div>}
        <div style={{ ...oneLine, marginTop: 26, fontSize: 46, color: ORANGE }}>{lines.price}</div>
        <div style={{ ...oneLine, marginTop: 8, fontSize: 36 }}>{lines.call}</div>
        <div style={{ position: "absolute", right: 44, bottom: 30, fontSize: 30, color: ORANGE }}>{APP_NAME}</div>
      </div>
    ),
    PREVIEW_SIZE,
  );
  // The drawing tool makes a PNG; a JPEG of the same picture is a fraction of its size (choice E).
  return sharp(Buffer.from(await drawing.arrayBuffer())).jpeg({ quality: 85 }).toBuffer();
}
