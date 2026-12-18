/**
 * The two addresses of connecting a calendar on the website, for either service
 * (plans/145-calls-in-your-own-calendar, parts 3 and 4): the one the Account page's button posts to, which sends
 * the person to the service's own screen, and the one the service sends them back to. Built like "Connect your
 * YouTube": a note of who started is kept in a cookie only this server can read and that is sent only to the
 * service's return address. Each service's two route files call these with their service.
 */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { withNotice } from "@/lib/notice";
import { fromThisSite } from "@/lib/same-site";
import { getUser, requireUser } from "@/lib/session";
import { finishConnect, finishConnectFromApp, isAppState, startConnect } from "./connections";
import type { CalendarService } from "./services";

/** Sends the browser on, to a page of our own or to the service's screen. Never to an address a request named. */
function goTo(address: string): Response {
  return new Response(null, { status: 303, headers: { location: address, "cache-control": "no-store" } });
}

/**
 * The page's button is a plain form that posts here. Whatever is wrong, the person ends on a page of our own.
 * (The phone app starts through its own door, src/lib/app-door/calendar-steps.ts.)
 */
export async function startOnWebsite(request: Request, service: CalendarService): Promise<Response> {
  // Only from our own page: another website cannot send a signed-in person's browser off to the service.
  if (!fromThisSite(request.headers)) return new Response("Not allowed.", { status: 403, headers: { "cache-control": "no-store" } });
  const user = await getUser();
  if (!user) return goTo(`/login?next=${encodeURIComponent("/account")}`);
  if (user.paused) return goTo("/paused");
  // Not open for this person (the switch is off and they are no named test person): the page had no button, and
  // the address does nothing.
  const login = service.openFor(user.email) ? startConnect({ userId: user.id, now: new Date(), service }) : null;
  if (!login) return goTo("/account");
  (await cookies()).set(service.cookie.name, login.note, {
    httpOnly: true,
    secure: true,
    // "lax" is what lets the cookie come back when the service returns the person to us.
    sameSite: "lax",
    path: service.cookie.path,
    maxAge: login.maxAgeSeconds,
  });
  return goTo(login.url);
}

/**
 * Where the service sends a person back. From the website, the person ends on the Account page: with the line
 * that says the calendar is connected, or with one sentence when nothing was connected.
 *
 * A return that was started in the phone app is told first, by the shape of the value the service hands back.
 * Then no cookie is read or removed and nobody has to be signed in to the website: the phone's browser sheet has
 * no sign-in of ours, and whoever it does know is not the person in the app. Who the try is for is read from the
 * try. It ends on a fixed page that says nothing about the result; the app asks for that itself.
 */
export async function returnToWebsite(request: NextRequest, service: CalendarService): Promise<never> {
  const query = request.nextUrl.searchParams;
  const back = { service, code: query.get("code"), state: query.get("state"), refused: query.has("error"), now: new Date() };
  if (isAppState(back.state)) {
    await finishConnectFromApp(back).catch((error: unknown) => {
      console.error("[calendar] a return from the phone app failed", error instanceof Error ? error.name : "error");
    });
    redirect("/calendar/done");
  }
  const jar = await cookies();
  const note = jar.get(service.cookie.name)?.value;
  // Removed first, before the login check, the settings or any request: a second visit to this address finds no
  // note, so a return counts once.
  jar.delete({ name: service.cookie.name, path: service.cookie.path });

  // Someone who is not logged in is sent to log in, and has to start again from the Account page.
  const user = await requireUser("/account");
  const said = await finishConnect({ ...back, note, userId: user.id }).catch((error: unknown) => {
    console.error("[calendar] a return failed", error instanceof Error ? error.name : "error");
    return service.words.notConnected;
  });
  // Connected: the page's own line says so, and nothing else is said.
  redirect(`${said ? withNotice("/account", said) : "/account"}#calendar`);
}
