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
 * (The names are no links here: each document has its link above the tick.) A sentence that does not mark every
 * document exactly once is not used, and a server from before the piece sends none: then the sentence's English
 * beginning with the documents' names after it, as before.
 */
export function tickSaid(form: Pick<AppHosting["form"], "tick" | "tickWhole">, agreements: Agreements): string {
  const pieces = typeof form.tickWhole === "string" ? agreementPieces(form.tickWhole, agreements.length) : null;
  return pieces ? pieces.map((piece) => (typeof piece === "string" ? piece : agreements[piece.document].title)).join("") : tickWords(form.tick, agreements);
}

/**
 * The words of the link that opens a document: the server's, or the English ones for a server from before the piece.
 * (Those English words stay written here on purpose, plans/171, part 4, piece 4a: they belong to what a host agrees
 * to, which only the server says in a language (`read`, the area "host-terms"), and a server from before the piece
 * says the whole screen in English.)
 */
export const readSaid = (one: Agreements[number]): string => (typeof one.read === "string" && one.read !== "" ? one.read : `Read the ${one.title}`);
