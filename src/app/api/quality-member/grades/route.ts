import { readBatch } from "@/lib/quality-member/rules";
import { saveMemberBatch } from "@/lib/quality-member/save";
import { fromMember } from "@/lib/quality-member/switch";

export const dynamic = "force-dynamic";

/** A full batch of 500 lines is about 100,000 characters. */
const LONGEST = 400_000;

/**
 * The second private address of the hidden member's program (plans/77-bad-connection-refund.md):
 * "this call, this person, this grade, this time". Only the program is listened to, by its
 * secret; everyone else gets "not found". What is kept, and what is dropped, is decided in
 * src/lib/quality-member/save.ts.
 */
export async function POST(request: Request) {
  if (!fromMember(request.headers)) return new Response("Not found", { status: 404 });
  const text = await request.text();
  if (text.length === 0 || text.length > LONGEST) return Response.json({ error: "Too long or empty." }, { status: 400 });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return Response.json({ error: "Not readable." }, { status: 400 });
  }
  const batch = readBatch(body);
  if (!batch) return Response.json({ error: "Not what the program sends." }, { status: 400 });
  return Response.json(await saveMemberBatch(batch, new Date()));
}
