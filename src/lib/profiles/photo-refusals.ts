/**
 * What the server refuses a step on a photo with, and why a picture cannot be used (the area "photo-refusals",
 * plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3f).
 *
 * `chooseAccount` is thrown as a `ProfileError` that knows its sentence; whoever catches it says it in the
 * reader's language (`refusalSaid`, src/words/said.ts). `choosePicture` and `tooLarge` are said as they are, to
 * an upload that is refused before anything is read.
 *
 * The others are the reasons a file is no picture we can use. They are thrown where the file is read or copied,
 * far from any reader, and the try keeps the reason in English in the database (`detail`). The sentence a person
 * is told looks its reason up here and says it in their language (`reasonSaid`, ./photo-words.ts). The copy of a
 * picture is made by the same function for a project's diary (src/lib/projects/copy.ts reads its reasons from
 * here, so each stands once); the step that adds a picture to a diary says them in the host's language too
 * (plans/171, piece 4k).
 *
 * `{points}`: how many points a side needs at least, a number of the code.
 *
 * An area of its own: only areas whose names end in "-refusals" are looked in for a refusal's sentence, and the
 * phone apps do not carry them (the server says them). Sentences only. Imports nothing.
 */
export const PHOTO_REFUSALS = {
  /** "Use my … photo" for a network that is none of the person's buttons. */
  chooseAccount: "Choose one of your confirmed accounts.",
  /** What was sent is no file form. */
  choosePicture: "Please choose a picture.",
  tooLarge: "A picture can be up to 10 MB.",
  /** The upload broke off, or is no form that can be read. */
  unreadable: "The upload could not be read. Please try again.",
  /** No file, or more than one, or a file in another field. */
  chooseOne: "Please choose one picture.",
  wrongKind: "Please use a JPEG, PNG or WebP picture.",
  moving: "A picture that moves cannot be used. Please use a still picture.",
  notAPicture: "That file could not be read as a picture. Please try another one.",
  tooManyPoints: "That picture is too large. Please use one with fewer than 50 million points.",
  tooSmall: "That picture is too small. It needs at least {points, plural, one {# point} other {# points}} on each side.",
  tooThin: "That picture is too long and thin. Once it is shrunk to fit, it needs at least {points, plural, one {# point} other {# points}} on each side.",
  tooDetailed: "That picture is too detailed to be kept under 1 MB. Please try another one.",
} as const;
