import type { Metadata } from "next";
import { stopFollowEmailsWithToken } from "@/lib/follows/emails";
import { readStops, stopMarketingWithToken, unsubscribeWithToken } from "@/lib/notifications/unsubscribe";
import { switches } from "@/lib/safety/switches";
import { hostNameForStop, stopWaitWithToken } from "@/lib/waits/waits";
import { SitePage } from "@/components/site-page";
import { say } from "@/lib/home/say";
import { viewerLanguage } from "@/lib/language";
import { words } from "@/words/areas";

export async function generateMetadata(): Promise<Metadata> {
  return { title: words(await viewerLanguage(), "email-choices").tabTitle };
}

/**
 * The page behind the "stop these emails" link of an email. Opening it does nothing; pressing
 * the button does. No login needed. The link says which emails it stops: reminders, or with
 * `what=follows` the emails about hosts the person follows (plans/31), or with `what=wait` and a host
 * being told when that one host has a time open (plans/149), or with `what=marketing` advertising emails from
 * Connect itself (plans/170). Each stops only its own.
 *
 * Every sentence is said in the reader's language: the area "email-choices"
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4l), and "Stopped." from the area "notify".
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
  const language = await viewerLanguage();
  const said = words(language, "email-choices");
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
      <h1 className="text-2xl font-semibold">{wait ? said.title.wait : marketing ? said.title.marketing : follows ? said.title.follows : said.title.reminders}</h1>
      {(wait || marketing) && done === "yes" ? (
        <p className="mt-4 text-sm">{words(language, "notify").nowStopped}</p>
      ) : marketing && done !== "no" ? (
        <form action={stop} className="mt-4 text-sm">
          <input type="hidden" name="token" value={value} />
          <input type="hidden" name="what" value="marketing" />
          <button type="submit" className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
            {said.stopThese}
          </button>
        </form>
      ) : wait && done !== "no" ? (
        hostName ? (
          <form action={stop} className="mt-4 text-sm">
            <input type="hidden" name="token" value={value} />
            <input type="hidden" name="what" value="wait" />
            <input type="hidden" name="host" value={handle} />
            <button type="submit" className="rounded bg-blue-600 px-4 py-2 font-medium text-white">
              {say(said.stopTelling, { name: hostName }, language)}
            </button>
          </form>
        ) : (
          <p className="mt-4 text-sm">{said.notValid}</p>
        )
      ) : done === "yes" ? (
        <p className="mt-4 text-sm">
          {follows ? said.done.follows : said.done.reminders}
        </p>
      ) : done === "no" ? (
        <p className="mt-4 text-sm">{marketing ? said.notValid : said.notValidSignIn}</p>
      ) : (
        <form action={stop} className="mt-4 text-sm">
          <input type="hidden" name="token" value={value} />
          <input type="hidden" name="what" value={follows ? "follows" : "reminders"} />
          <p>
            {follows ? (diaries ? said.ask.followsAndDiaries : said.ask.follows) : said.ask.reminders}
          </p>
          <button type="submit" className="mt-4 rounded bg-blue-600 px-4 py-2 font-medium text-white">
            {follows ? said.stopThese : said.stopReminders}
          </button>
        </form>
      )}
    </SitePage>
  );
}
