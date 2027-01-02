/**
 * The plain logic of the app's screen "My earnings"
 * (plans/45-phone-apps/16-a-hosts-earnings.md): checking the server's answer before the screen
 * reads it, and choosing what to say after a press. No phone in it, so it can be tested on its own.
 *
 * No rule about money is here: no charge, no 24 hours, no amount. The app shows the server's
 * sentences and totals as they come.
 */
import type { AppEarnings, AppPart } from "../../../src/lib/app-door/types";
import type { Answer } from "./api-rules";
import { isDisputeLink, isDisputeList } from "./dispute-rules";
import { isOwedList } from "./owed-rules";

const isThing = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string";
const isTextOrNull = (value: unknown): value is string | null => value === null || typeof value === "string";
const isTextOrNone = (value: unknown): value is string | undefined => value === undefined || typeof value === "string";
const isTexts = (value: unknown): value is string[] => Array.isArray(value) && value.every(isText);
// (A part is drawn by what it carries: stressed words where it has "bold", else a moment.)
const isPart = (value: unknown): value is AppPart => isText(value) || (isThing(value) && ("bold" in value ? isText(value.bold) : isText(value.time) && !Number.isNaN(Date.parse(value.time))));
const isSentence = (value: unknown): value is AppPart[] => Array.isArray(value) && value.every(isPart);

const isReadyFrom = (value: unknown): boolean => isThing(value) && isText(value.stressed) && value.stressed !== "" && isText(value.before) && isText(value.things) && isText(value.after);
const isReadyLine = (value: unknown): boolean => isThing(value) && isSentence(value.what) && value.what.length > 0 && isText(value.share) && value.share !== "" && isTextOrNull(value.callId);

/** Whether the server's answer about a host's earnings is whole: either the sentence for "no earnings box", or the box. Anything else is treated as not reached. */
export function isEarnings(value: unknown): value is AppEarnings {
  if (!isThing(value) || !isText(value.title) || !isTextOrNull(value.lastKnown) || !isTextOrNull(value.none) || !isTextOrNull(value.toPayouts) || !isTextOrNull(value.statement)) return false;
  const { box } = value;
  // One of the two, never both and never neither: a screen with nothing on it would look like "no earnings".
  if (box === null) return isText(value.none) && value.none !== "";
  if (value.none !== null || !isThing(box)) return false;
  if (!isTexts(box.rules) || !(box.rulesFold === undefined || isText(box.rulesFold)) || !isSentence(box.ready) || box.ready.length === 0 || !(box.why === null || isSentence(box.why)) || !(box.last === null || isSentence(box.last)) || !(box.owed === null || isOwedList(box.owed)) || !(box.disputes === null || isDisputeList(box.disputes)) || !isText(box.after)) return false;
  // The ready amount cut around what it is from, and the lines of what is ready (plans/186). A server from before sends neither.
  if (!(box.readyFrom === undefined || isReadyFrom(box.readyFrom)) || !(box.readyLines === undefined || (Array.isArray(box.readyLines) && box.readyLines.every(isReadyLine)))) return false;
  // The ready amount by itself, drawn green (1 January 2027). A server from before sends none.
  if (!(box.readyAmount === undefined || (isText(box.readyAmount) && box.readyAmount !== ""))) return false;
  const { collect, waiting } = box;
  // A button is only drawn with everything it needs: its number, its sentence, both answers' words, and what to say when no answer comes.
  if (collect !== null && !(isThing(collect) && isText(collect.id) && collect.id !== "" && isText(collect.words) && collect.words !== "" && isText(collect.button) && isText(collect.no) && isText(collect.notKnown) && collect.notKnown !== "")) return false;
  // The question asked once more and its "yes": the server's since plans/171, piece 3i. A server from before sends neither.
  if (collect !== null && !(isTextOrNone(collect.sure) && isTextOrNone(collect.yes))) return false;
  if (waiting !== null && !(isThing(waiting) && isSentence(waiting.words) && Array.isArray(waiting.lines) && waiting.lines.every((line) => isThing(line) && isSentence(line.words) && isTextOrNull(line.callId) && (line.dispute === null || isDisputeLink(line.dispute))))) return false;
  // The two names of the button a long list is folded behind. A server from before sends none.
  if (waiting !== null && !(waiting.fold === undefined || (isThing(waiting.fold) && isText(waiting.fold.show) && waiting.fold.show !== "" && isText(waiting.fold.hide) && waiting.fold.hide !== ""))) return false;
  return true;
}

/**
 * The list under "Not ready yet" is shown at once up to this many lines, as on the website's earnings box. A longer
 * one is folded behind one button, so that a busy host's thirty lines do not push her last collection, what she
 * owes back, her bank disputes and the line about the yearly statement far down
 * (plans/63-three-small-decisions.md). The total above the list always stands.
 */
export const WAITING_LINES_AT_ONCE = 6;

/**
 * Whether the list of what is not ready yet is folded, by its number of lines. The button's two names are the
 * server's, in her language (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3i): from a server that
 * sends none yet, a button would have no name, so the list stands open.
 */
export const waitingFolds = (lines: number, fold: { show: string; hide: string } | undefined): boolean => lines > WAITING_LINES_AT_ONCE && fold !== undefined;

/** The name of the button that opens and closes a folded list, as the server sent the two: "Show all 30 lines", "Hide the list". */
export const waitingFoldLabel = (open: boolean, fold: { show: string; hide: string }): string => (open ? fold.hide : fold.show);

/**
 * What the screen says after a press of "Collect earnings". The server's own sentence when it
 * answered: that the collection was accepted, why it was refused, or that nobody can say what
 * happened. When no answer came back, or one that cannot be read, the press may or may not have
 * been taken: then the sentence the server handed over with the button for exactly that
 * (`notKnown`) is said, never "it was collected" and never "try again".
 */
export function saidAfterPress(answer: Answer<{ said?: unknown }>, notKnown: string): string {
  if (answer.ok) return isText(answer.data?.said) && answer.data.said !== "" ? answer.data.said : notKnown;
  return answer.code === "unreachable" ? notKnown : answer.message;
}

type Box = NonNullable<AppEarnings["box"]>;

/**
 * What the box on a host's home screen shows (plans/186-collect-on-home.md): the ready amount with the way to
 * what it is from, and the button. Only while a press would be taken (the server then sends the button), and only
 * from a server that sends the cut sentence. In every other case the home screen has no box.
 */
export function homeCollectOf(answer: AppEarnings | null): { from: NonNullable<Box["readyFrom"]>; collect: NonNullable<Box["collect"]>; /** The ready amount, drawn green; none from a server from before it. */ amount: string | null } | null {
  const box = answer?.box;
  return box?.collect && box.readyFrom ? { from: box.readyFrom, collect: box.collect, amount: box.readyAmount ?? null } : null;
}
