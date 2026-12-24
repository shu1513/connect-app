import type { Metadata } from "next";
import { stopFollowEmailsWithToken } from "@/lib/follows/emails";
import { readStops, stopMarketingWithToken, unsubscribeWithToken } from "@/lib/notifications/unsubscribe";
import { switches } from "@/lib/safety/switches";
import { hostNameForStop, stopWaitWithToken } from "@/lib/waits/waits";
import { SitePage } from "@/components/site-page";

export const metadata: Metadata = { title: "Email choices" };

/**
 * The page behind the "stop these emails" link of an email. Opening it does nothing; pressing
 * the button does. No login needed. The link says which emails it stops: reminders, or with
 * `what=follows` the emails about hosts the person follows (plans/31), or with `what=wait` and a host
 * being told when that one host has a time open (plans/149), or with `what=marketing` advertising emails from
 * Connect itself (plans/170). Each stops only its own.
 */
export default async function UnsubscribePage(props: PageProps<"/unsubscribe">) {
  const { token, done, what, host } = await props.searchParams;
  const value = typeof token === "string" ? token : "";
  const follows = readStops(what) === "follows";
  const wait = readStops(what) === "wait";
  const marketing = readStops(what) === "marketing";
  const handle = typeof host === "string" ? host : "";
  // Her name is shown only to the person the link belongs to, and only for a host he waits for: never words out of
  // the address itself, and never whether a handle is somebody's.
  const hostName = wait ? await hostNameForStop(value, handle) : null;
  // The diary is only named while projects are switched on at all (plans/69, decision 6).
  const diaries = follows && (await switches()).projects !== "off";
  async function stop(formData: FormData) {
    "use server";
    const stopsFollows = readStops(formData.get("what")) === "follows";
    const secret = String(formData.get("token") ?? "");
    if (readStops(formData.get("what")) === "wait") {
      const stopped = await stopWaitWithToken(secret, String(formData.get("host") ?? ""));
      const { redirect: go } = await import("next/navigation");
      go(`/unsubscribe?done=${stopped ? "yes" : "no"}&what=wait`);
    }
    if (readStops(formData.get("what")) === "marketing") {
      const stopped = await stopMarketingWithToken(secret);
      const { redirect: go } = await import("next/navigation");
      go(`/unsubscribe?done=${stopped ? "yes" : "no"}&what=marketing`);
    }
    const ok = stopsFollows ? await stopFollowEmailsWithToken(secret) : await unsubscribeWithToken(secret);
    const { redirect } = await import("next/navigation");
    redirect(`/unsubscribe?done=${ok ? "yes" : "no"}${stopsFollows ? "&what=follows" : ""}`);
  }
  return (
    <SitePage className="mx-auto w-full max-w-md px-4 py-16">
      <h1 className="text-2xl font-semibold">{wait ? "A time that opens" : marketing ? "Advertising emails" : follows ? "Emails about hosts you follow" : "Reminder emails"}</h1>
      {(wait || marketing) && done === "yes" ? (
        <p className="mt-4 text-sm">Stopped.</p>
      ) : marketing && done !== "no" ? (
        <form action={stop} className="mt-4 text-sm">
          <input type="hidden" name="token" value={value} />
          <input type="hidden" name="what" value="marketing" />
          <button type="submit" className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
            Stop these emails
          </button>
        </form>
      ) : wait && done !== "no" ? (
        hostName ? (
          <form action={stop} className="mt-4 text-sm">
            <input type="hidden" name="token" value={value} />
            <input type="hidden" name="what" value="wait" />
            <input type="hidden" name="host" value={handle} />
            <button type="submit" className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
              Stop telling me about {hostName}
            </button>
          </form>
        ) : (
          <p className="mt-4 text-sm">That link is not valid.</p>
        )
      ) : done === "yes" ? (
        <p className="mt-4 text-sm">
          {follows
            ? "Done. You will not get emails about hosts you follow any more. You still follow them, and your choices for each host are kept: you can switch these emails back on from your account page."
            : "Done. You will not get reminder emails any more. You can switch them back on from your account page."}
        </p>
      ) : done === "no" ? (
        <p className="mt-4 text-sm">{marketing ? "That link is not valid." : "That link is not valid. Sign in and change your choice on your account page instead."}</p>
      ) : (
        <form action={stop} className="mt-4 text-sm">
          <input type="hidden" name="token" value={value} />
          <input type="hidden" name="what" value={follows ? "follows" : "reminders"} />
          <p>
            {follows
              ? `Stop all emails about hosts you follow (when one is available now${diaries ? ", or writes in their diary" : ""})? You keep following them. Other emails are not changed.`
              : "Stop reminder emails before calls? Emails about things that happen (an answer, a cancellation, money) are still sent."}
          </p>
          <button type="submit" className="mt-4 rounded bg-blue-600 px-4 py-2 font-medium text-white">
            {follows ? "Stop these emails" : "Stop reminder emails"}
          </button>
        </form>
      )}
    </SitePage>
  );
}
