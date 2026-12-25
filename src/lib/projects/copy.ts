/**
 * Making Connect's own copy of an uploaded picture (plans/23, "What Connect does with a picture";
 * plans/24, "Making Connect's copy"). The file as it arrived is never kept, checked or shown: only
 * this copy is.
 *
 * The copy is a JPEG in standard colours, turned the right way up, no wider or taller than 1,600
 * pixels and no larger than 1 MB, with nothing of what was hidden in the file: not the place the
 * photo was taken, not the camera, not the file's own colour description.
 */
import sharp, { type Metadata, type OutputInfo } from "sharp";
import { PHOTO_REFUSALS } from "@/lib/profiles/photo-refusals";
import { isAnimatedPng, PICTURE, pictureKind, ProjectError } from "./rules";

export type Copy = { bytes: Buffer; width: number; height: number };

// Why a file is no picture we can use. The sentences stand in the area "photo-refusals" (plans/171, piece 3f): a
// person's photo is copied here too, and its page says the reason in the reader's language. Each is thrown as a
// refusal that knows its sentence: its text is the English it always was, which a try for a photo keeps, and the
// step that adds a picture to a diary says it in the host's language (plans/171, piece 4k).
const WHY = PHOTO_REFUSALS;
const WRONG_KIND = WHY.wrongKind;
const MOVING = WHY.moving;
const UNREADABLE = WHY.notAPicture;
/** How many points each side needs, as the two sentences about a small picture say it. */
const sides = { points: PICTURE.minSide };

/**
 * The copy of this file, or a ProjectError with words for the host. Heavy work: the caller makes
 * sure only one picture is worked on at a time.
 *
 * With `square`, the copy is a square cut from the middle of the picture, at most that many points
 * on each side and never enlarged: what a person's uploaded photo is (plans/35). Everything else
 * about the copy is the same.
 */
export async function makeCopy(original: Buffer, options: { square?: number } = {}): Promise<Copy> {
  if (original.length > PICTURE.uploadMaxBytes) throw new ProjectError(WHY.tooLarge);
  const kind = pictureKind(original);
  if (!kind) throw new ProjectError(WRONG_KIND);
  if (kind === "png" && isAnimatedPng(original)) throw new ProjectError(MOVING);

  // The limit on points is set on the reader itself, so a small file that would unpack into something
  // enormous is refused before it is unpacked. The reader's own strictness about broken data is left as it is.
  const open = () => sharp(original, { limitInputPixels: PICTURE.maxPixels });
  let seen: Metadata;
  try {
    seen = await open().metadata();
  } catch {
    throw new ProjectError(UNREADABLE);
  }
  // What the reader found must be what the first bytes said. Anything else is a file dressed up as another.
  if (seen.format !== kind) throw new ProjectError(WRONG_KIND);
  if ((seen.pages ?? 1) > 1) throw new ProjectError(MOVING);
  if (!seen.width || !seen.height) throw new ProjectError(UNREADABLE);
  if (seen.width * seen.height > PICTURE.maxPixels) throw new ProjectError(WHY.tooManyPoints);
  if (Math.min(seen.width, seen.height) < PICTURE.minSide) throw new ProjectError(WHY.tooSmall, sides);
  // A square is as large as the picture's shorter side allows, up to the size asked for. (Turning the picture the
  // right way up swaps its sides at most, so the shorter side is the same before and after.)
  const square = options.square ? Math.min(options.square, seen.width, seen.height) : null;

  for (const quality of PICTURE.qualities) {
    let made: { data: Buffer; info: OutputInfo };
    try {
      made = await open()
        // Turned the right way up first: the note that says which way is up is among what is left out.
        .rotate()
        .resize(square ? { width: square, height: square, fit: "cover", position: "centre" } : { width: PICTURE.side, height: PICTURE.side, fit: "inside", withoutEnlargement: true })
        // White behind anything see-through: a JPEG cannot be see-through.
        .flatten({ background: "#ffffff" })
        // Written in standard colours (the file's own colour description is used for that, then left out),
        // and without anything else that was hidden in the file. Both are what the library does unless told otherwise.
        .jpeg({ quality, mozjpeg: true })
        .toBuffer({ resolveWithObject: true });
    } catch {
      throw new ProjectError(UNREADABLE);
    }
    // A very long, thin picture is large enough as it comes and too small once it is shrunk to fit. The copy is what is checked and shown, so the copy must be large enough.
    if (Math.min(made.info.width, made.info.height) < PICTURE.minSide) throw new ProjectError(WHY.tooThin, sides);
    if (made.data.length <= PICTURE.maxBytes) return { bytes: made.data, width: made.info.width, height: made.info.height };
  }
  throw new ProjectError(WHY.tooDetailed);
}
