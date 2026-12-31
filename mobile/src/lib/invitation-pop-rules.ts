/**
 * The plain logic of the box that shows an invitation to a host's membership once, over whatever
 * screen is in front (plans/124-invite-after-a-call.md): checking the server's answer before the
 * box reads it, which invitations this phone has shown, and on which screens the box waits. Plain
 * logic with no phone in it, so it can be tested on its own.
 */
import type { AppInvitationPop as Invitation, AppPart } from "../../../src/lib/app-door/types";
import { isId } from "./book-rules";

const isThing = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string";
const said = (value: unknown): value is string => isText(value) && value.trim() !== "";
const isMoment = (value: unknown): value is string => isText(value) && !Number.isNaN(Date.parse(value));
const isPart = (value: unknown): value is AppPart => isText(value) || (isThing(value) && (isText(value.bold) || isMoment(value.time)));

/**
 * The invitation in the server's answer (the list of memberships, which carries it), when it is whole; null for
 * "none", for a server from before it, and for an answer that cannot be read.
 */
export function invitationIn(data: unknown): Invitation | null {
  if (!isThing(data) || !isThing(data.invitation)) return null;
  const { inviteId, membershipId, title, message, words, accept, decline } = data.invitation;
  if (!isId(inviteId) || !isId(membershipId) || !said(title) || !said(accept) || !said(decline)) return null;
  if (!Array.isArray(words) || words.length === 0 || !words.every(isPart)) return null;
  // What the host wrote with it (plans/195-invite-with-a-message.md): whole, with the name it is signed with, or none.
  const wrote = isThing(message) && said(message.words) && said(message.from) ? { words: message.words, from: message.from } : null;
  if (message !== null && message !== undefined && !wrote) return null;
  return { inviteId, membershipId, title, message: wrote, words, accept, decline };
}

/** How many shown invitations the phone remembers: an invitation is open for 24 hours, so the last few are enough. */
const KEEP = 20;

/** The invitations this phone has shown, as it kept them. Anything it cannot read is "none": better shown twice than never. */
export function shownFrom(kept: string | null): string[] {
  try {
    const list: unknown = JSON.parse(kept ?? "[]");
    return Array.isArray(list) ? list.filter(isText) : [];
  } catch {
    return [];
  }
}

/** The same list with one more, as the phone keeps it. */
export function withShown(list: string[], inviteId: string): string {
  return JSON.stringify([...list.filter((one) => one !== inviteId), inviteId].slice(-KEEP));
}

/**
 * Whether the box may come up on this screen. Never during a call (the founder: it shows "never
 * during a call"), and not on the invitation's own screen, where the person is reading it already.
 */
export function mayShowOn(path: string, membershipId: string): "show" | "wait" | "seen" {
  if (path === "/room" || path.startsWith("/room/")) return "wait";
  return path === `/memberships/${membershipId}` ? "seen" : "show";
}
