import { answer, appRequest, refuse } from "@/lib/app-door/gate";
import { putRoomBackAway } from "@/lib/membership/room-back";

/**
 * The home row "Maya Chen has room for your membership again", from the phone app
 * (plans/191-members-when-dates-are-taken-off.md, rule 3), on the very function the website uses:
 *
 *   POST /api/app/room-back  { away: membershipId }   "×" on the row
 *
 * The member is whoever is signed in, never something that was sent: a membership that is not theirs changes
 * nothing, and the answer is the same.
 */
export async function POST(request: Request) {
  const asked = await appRequest(request, "member");
  if (asked instanceof Response) return asked;
  const sent: unknown = await request.json().catch(() => null);
  const given = (sent !== null && typeof sent === "object" ? sent : {}) as { away?: unknown };
  if (typeof given.away !== "string" || given.away === "") return refuse("not_valid");
  await putRoomBackAway(asked.person!.id, given.away, new Date());
  return answer({ done: true });
}
