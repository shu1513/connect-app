/**
 * The home row "Maya Brooks personally invited you to become a member" (plans/195-invite-with-a-message.md), as the
 * server sends it: read as something that may be anything. One that cannot be read is left out; a server from
 * before the row sends none.
 */
import type { AppInvitationRow } from "../../../src/lib/app-door/types";
import { isId } from "./book-rules";

const isThing = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const said = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";

export function invitationRowOf(value: unknown): AppInvitationRow | null {
  if (!isThing(value)) return null;
  const { inviteId, membershipId, handle, name, photoId, title, open } = value;
  if (!isId(inviteId) || !isId(membershipId) || !said(handle) || !said(name) || !said(title) || !said(open)) return null;
  if (!(photoId === null || said(photoId))) return null;
  return { inviteId, membershipId, handle, name, photoId, title, open };
}
