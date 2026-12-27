/**
 * What stands with the tick for the Host Agreement, on the Hosting screen's box and on the form someone applies
 * with (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3c). The words are what a host agrees to, so
 * the server says them (the area "host-terms" is not carried in the app); what is here only puts them together.
 * No phone in it, so it can be tested on its own.
 */
import type { AppHosting } from "../../../src/lib/app-door/types";
import { agreementPieces } from "../../../src/lib/home/welcome-words";
import { tickWords } from "./hosting-rules";

type Agreements = AppHosting["agreements"];

/**
 * The sentence beside the tick: the server's whole sentence, with each document's own name at its marked place.
 * (The names are no links here: each document has its link above the tick. A tick is only drawn any more for a
 * server from before the line by the button, `pressParts`.) A sentence that does not mark every
 * document exactly once is not used, and a server from before the piece sends none: then the sentence's English
 * beginning with the documents' names after it, as before.
 */
export function tickSaid(form: Pick<AppHosting["form"], "tick" | "tickWhole">, agreements: Agreements): string {
  const pieces = typeof form.tickWhole === "string" ? agreementPieces(form.tickWhole, agreements.length) : null;
  return pieces ? pieces.map((piece) => (typeof piece === "string" ? piece : agreements[piece.document].title)).join("") : tickWords(form.tick, agreements);
}

/**
 * The one line above the button that accepts, where no box is ticked (plans/181, part 2): the server's sentence,
 * with the words of the app's own button and each document's own name put in ('By pressing "Create my host
 * profile" you agree to the Host Agreement.'). Null when there is nothing to draw it from: a server from before
 * sends none, and a sentence is not used that does not name the button exactly once in its plain words (inside a
 * mark the place would be dropped with the mark's own words), does not mark every document exactly once, or
 * would name a document that has no title. The tick is then shown, as before.
 */
export function pressSaid(form: Pick<AppHosting["form"], "pressWhole">, button: string, agreements: Agreements): string | null {
  const parts = pressParts(form, button, agreements);
  return parts ? parts.map((part) => (typeof part === "string" ? part : agreements[part.document].title)).join("") : null;
}

/**
 * The same line in its parts, for drawing it: plain words (the button's own words already put in), and for each
 * document its place, which the screen draws as that document's name and as the link that opens its exact
 * version (the founder, 27 December 2026: the name inside the line is the link, as on the website, and no
 * separate "Read the Host Agreement" stands above it). Null exactly when `pressSaid` is null.
 */
export function pressParts(form: Pick<AppHosting["form"], "pressWhole">, button: string, agreements: Agreements): (string | { document: number })[] | null {
  const whole = form.pressWhole;
  if (typeof whole !== "string" || whole.split(BUTTON).length !== 2 || button.trim() === "") return null;
  const pieces = agreementPieces(whole, agreements.length);
  if (!pieces || agreements.some((one) => typeof one.title !== "string" || one.title.trim() === "")) return null;
  // (Counted piece by piece, as it is put in: two halves of the place on either side of a mark are no place.)
  if (pieces.reduce((count, piece) => count + (typeof piece === "string" ? piece.split(BUTTON).length - 1 : 0), 0) !== 1) return null;
  return pieces.map((piece) => (typeof piece === "string" ? piece.split(BUTTON).join(button) : { document: piece.document }));
}
const BUTTON = "{button}";

/**
 * The words of the link that opens a document: the server's, or the English ones for a server from before the piece.
 * (Those English words stay written here on purpose, plans/171, part 4, piece 4a: they belong to what a host agrees
 * to, which only the server says in a language (`read`, the area "host-terms"), and a server from before the piece
 * says the whole screen in English.)
 */
export const readSaid = (one: Agreements[number]): string => (typeof one.read === "string" && one.read !== "" ? one.read : `Read the ${one.title}`);
