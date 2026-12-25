/**
 * What the server refuses a host's step on her project with (the area "project-refusals",
 * plans/171-the-app-in-your-language/04-everything-else.md, piece 4k, first half).
 *
 * They are thrown as a `ProjectError` that knows its sentence (./rules.ts), far from any reader; the page or the
 * form's step that catches one says it in the reader's language (`refusalSaid`, src/words/said.ts). A few are
 * said as they are, by a step that refuses before anything is tried: `tickFirst`, `unreadable`, `refusedBefore`,
 * `cannotBeUsed`, `pictureWentWrong`.
 *
 * An area of its own: only areas whose names end in "-refusals" are looked in for a refusal's sentence. ONLY THE
 * WEBSITE says them, like the rest of a project (./words.ts): the phone apps do not carry this area, and no file
 * of the apps' door reads it.
 *
 * Not here, because each stands once: why a file is no picture we can use, "Please choose a picture.", "A picture
 * can be up to 10 MB." and "Please choose one picture." (the area "photo-refusals"), "Another picture is being
 * worked on right now. …" (the area "photo"), "Something went wrong. Nothing was changed. Please try again."
 * (the area "request-refusals"). What only the app's people read when they hide a post or remove a picture
 * (./posts.ts, ./moderation.ts) stays English.
 *
 * `{app}`: the app's name. `{max}`, `{most}`: numbers of the code; the two largest are written without a comma, as
 * they always were.
 *
 * Sentences only. Imports nothing.
 */
export const PROJECT_REFUSALS = {
  /** The founder's switch for projects does not cover her. */
  off: "Projects are not open at the moment.",
  /** A form names a project that is not her running one: an old tab, or no project at all. */
  notRunning: "That project is not running any more. Open the page again to see how things stand. Nothing was changed.",
  // Why she cannot start a project right now. Also the line in the place of the form that starts one.
  pausedStart: "Your account is paused, so you cannot start a project at the moment.",
  pageFirst: "Your host page must be approved before you can start a project.",
  payoutsFirst: "Your payout account must be ready before you can start a project.",
  identityFirst: "Confirm who you are before you start a project.",
  already: "You already have a project. End it before you start another.",
  // Its name and what it is about.
  nameNeeded: "Give your project a name.",
  nameLong: "Please keep the name under {max, plural, one {# character} other {# characters}}.",
  descriptionLong: "Please keep the description under {max, plural, one {{max} character} other {{max} characters}}.",
  /** The box of "Yes, end …" was not ticked. */
  tickFirst: "Tick the box to end your project. Nothing was changed.",
  // A post.
  postEmpty: "Write something in your post first.",
  postLong: "Please keep a post under {max, plural, one {{max} character} other {{max} characters}}.",
  linkWrong: "A link must be the address of a YouTube video or channel, for example https://www.youtube.com/watch?v=… or https://youtu.be/…",
  linksMany: "A post can have up to {most, plural, one {# YouTube link} other {# YouTube links}}.",
  postNotFound: "Post not found.",
  postEnded: "This project has ended, so its posts can no longer be changed.",
  postHidden: "This post was hidden by {app} and cannot be changed. You can remove it.",
  /** A post with a picture the app's people removed and reported is kept as it is. */
  postKept: "This post is kept by {app} and cannot be removed.",
  /** Said in the post's form itself, so a host whose account was paused while she typed keeps what she typed. */
  pausedWrite: "Your account is paused, so you cannot write or change posts at the moment.",
  // A post's pictures.
  pictureNotFound: "Picture not found.",
  uploadsOff: "Pictures cannot be uploaded at the moment.",
  picturesEnded: "This project has ended, so no pictures can be added to its posts.",
  picturesHidden: "This post was hidden by {app}, so no pictures can be added to it.",
  dayLimit: "You have uploaded {most, plural, one {# picture} other {# pictures}} in the last 24 hours, which is the limit. Please try again tomorrow.",
  postFull: "A post can have up to {most, plural, one {# picture} other {# pictures}}. Remove one first.",
  /** The upload broke off, or is no form that can be read. */
  unreadable: "That upload could not be read. Please try again.",
  /** The same picture, byte for byte, as one a check refused before. */
  refusedBefore: "This picture was not accepted before, so it was not added again.",
  /** The same picture as one the app's people removed and reported. */
  cannotBeUsed: "That picture cannot be used on {app}.",
  pictureWentWrong: "Something went wrong. The picture was not added. Please try again.",
} as const;
export type ProjectRefusals = typeof PROJECT_REFUSALS;
