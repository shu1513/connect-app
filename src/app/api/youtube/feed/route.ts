import { channelOfAddress, PUSH, readHubQuestion, signedByHub, videosOfMessage } from "@/lib/posts/push";
import { answerHub, takeHints } from "@/lib/posts/sources";

/**
 * Where Google's hub reaches Connect about YouTube's own messages for a new video
 * (plans/103-new-videos-as-posts.md, part 4). Nobody is signed in here: the hub is known by a mark
 * in the address that only Connect can make, and each message by a signature made with a secret
 * only Connect and the hub know. The rules are in src/lib/posts/push.ts.
 *
 * GET: the hub asks back after Connect signed up ("did you really ask for this channel?"). Connect
 * answers with the hub's own random words when it did, and with "not found" when it did not.
 * POST: a message. It is only a hint: the video's number is kept, and the helper asks YouTube
 * itself about it within about a minute.
 */
const notFound = () => new Response("not found", { status: 404 });
/** A message is always answered with "received": the hub would only send it again otherwise. */
const received = () => new Response(null, { status: 204 });

export async function GET(request: Request) {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) return notFound();
  const question = readHubQuestion(new URL(request.url).searchParams, secret);
  if (!question || !(await answerHub(question))) return notFound();
  return new Response(question.challenge, { status: 200, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
}

export async function POST(request: Request) {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) return notFound();
  const channel = channelOfAddress(new URL(request.url).searchParams, secret);
  if (!channel) return notFound();
  if (Number(request.headers.get("content-length") ?? 0) > PUSH.bodyMostBytes) return received();
  const body = new Uint8Array(await request.arrayBuffer());
  // A message that is too long, or not signed by the hub for this channel, is received and not read.
  if (body.byteLength > PUSH.bodyMostBytes || !signedByHub(body, request.headers.get("x-hub-signature"), channel, secret)) return received();
  await takeHints(channel, videosOfMessage(new TextDecoder().decode(body), channel));
  return received();
}
