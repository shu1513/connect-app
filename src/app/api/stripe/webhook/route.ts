import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { stripe } from "@/lib/payments/stripe";
import { handleStripeEvent } from "@/lib/payments/stripe-events";

/**
 * The inbox for Stripe's messages. Same pattern as the attendance log: check
 * the message is genuine, save it, and only then reply "ok".
 *
 * If handling a saved message fails, the always-on helper tries it again: until then the message
 * keeps its text. Once it is handled, the text is removed.
 */
export async function POST(request: Request) {
  // Stripe signs messages about Connect's own account and messages about hosts' payout accounts with two different
  // secrets (it calls the second kind a "Connect" endpoint). Both arrive here, and either secret may fit.
  const secrets = [process.env.STRIPE_WEBHOOK_SECRET, process.env.STRIPE_CONNECT_WEBHOOK_SECRET].filter((secret): secret is string => Boolean(secret));
  if (secrets.length === 0) return Response.json({ error: "Stripe messages are not set up." }, { status: 503 });

  const rawBody = await request.text();
  const signature = request.headers.get("stripe-signature") ?? "";
  let event;
  for (const secret of secrets) {
    event = await stripe().webhooks.constructEventAsync(rawBody, signature, secret).catch(() => undefined);
    if (event) break;
  }
  if (!event) return Response.json({ error: "Signature check failed." }, { status: 400 });

  // A repeated message has the same ID and is skipped.
  const inserted = await db
    .insert(schema.stripeEvents)
    .values({ id: event.id, type: event.type, payload: rawBody })
    .onConflictDoNothing()
    .returning({ id: schema.stripeEvents.id });
  if (inserted.length === 0) {
    const [existing] = await db.select().from(schema.stripeEvents).where(eq(schema.stripeEvents.id, event.id));
    if (existing?.processedAt) return Response.json({ ok: true, repeated: true });
  }

  try {
    await handleStripeEvent(event as never);
    // A handled message keeps its number and its kind, so that a repeat is still recognised, and no longer its text
    // (plans/45-phone-apps/19c): the text repeats people's details, and nothing reads it once the message is handled.
    await db.update(schema.stripeEvents).set({ processedAt: new Date(), payload: "" }).where(eq(schema.stripeEvents.id, event.id));
  } catch (error) {
    // It is saved. The always-on helper will handle it; Stripe does not need to send it again.
    console.error(`[payments] could not handle Stripe message ${event.id} yet`, error);
  }
  return Response.json({ ok: true });
}
