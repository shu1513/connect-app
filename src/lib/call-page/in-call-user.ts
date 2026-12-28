/**
 * Who is asking, at the website's addresses that a call's own screen needs while the call runs: where the call
 * stands, its notes about the connection, and "End call now" (plans/184-a-call-is-not-interrupted.md).
 *
 * A new version of an agreement can take effect in the middle of a call. Every other address then answers the
 * person as nobody (`getUser`) until they have accepted it. These few answer on: the call's screen must go on
 * reading its call, or it would take the call for over while the server lets it run. Signed in, with a confirmed
 * email address and an open account, is enough here, as at the phone apps' safety addresses
 * (src/lib/app-door/gate.ts); whose call it is is checked by each address as always. Joining a call, and asking for
 * more time, are not among them: those start something, and wait for the terms.
 *
 * And the sentence for someone the other addresses turned away (`turnedAwaySaid`).
 */
import "server-only";
import { whyNot } from "@/lib/app-door/rules";
import type { Language } from "@/lib/home/languages";
import { getSignedIn, type SignedIn } from "@/lib/session";
import { words } from "@/words/areas";

/** The signed-in person, also one who still has terms to accept. Null for nobody, a closed account, an unconfirmed address. */
export async function userInCall(): Promise<SignedIn | null> {
  const person = await getSignedIn();
  return person && whyNot("confirmed", person) === null ? person : null;
}

/**
 * What an address says to someone `getUser()` gave no person for. That is nobody at all ("Please sign in."), but also
 * someone who IS signed in and has terms to accept, or an email address to confirm: they are told that, in the
 * sentences the phone apps' door says for the same things, and not to sign in.
 */
export async function turnedAwaySaid(language: Language): Promise<string> {
  return words(language, "door")[whyNot("member", await getSignedIn()) ?? "not_signed_in"];
}

/**
 * The signed-in person's id when terms to accept are the only thing between them and the other addresses; null for
 * everybody else (nobody, a closed account, an address to confirm, and someone with nothing to accept).
 */
export async function owesOnlyTerms(): Promise<string | null> {
  const person = await getSignedIn();
  return person && whyNot("member", person) === "welcome_needed" ? person.id : null;
}
