/**
 * The call room for the phone app (plans/45-phone-apps/09-the-call.md): what its screen needs
 * before anyone enters, from the same gathering as the call's page (src/lib/call-page/gather.ts),
 * in the room's own sentences (the area "room", src/lib/home/room-words.ts). The entry pass itself comes from
 * the one join check (src/lib/video/enter.ts).
 *
 * The sentences are said in the asker's language (plans/171-the-app-in-your-language/02-a-customers-way.md,
 * piece 2l), for a customer and for a host alike: both sit in the same room.
 *
 * The answer is built field by field. No account id travels, and nothing about the other person
 * beyond the name this person already knows them by.
 */
import "server-only";
import { payAfterLive } from "@/lib/booking/pay-after";
import { gatherCallPage } from "@/lib/call-page/gather";
import { endCostFor, sureSaid } from "@/lib/call-page/end-words";
import { endSaid } from "@/lib/call-page/ended-said";
import { roomSaid } from "@/lib/call-page/room-said";
import { OLD_APP_CLOCK, PAY_AFTER_COUNTDOWN_SECONDS } from "@/lib/call-page/room-words";
import { roomOpensAt, roomState } from "@/lib/calls";
import { COUNTDOWN_SECONDS, WATCH_SECONDS } from "@/lib/extend/rules";
import { APP_NAME } from "@/lib/home/app-name";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { noteShown } from "@/lib/home/note-page";
import { notesWithSaid } from "@/lib/home/person-words";
import { say } from "@/lib/home/say";
import { CONFIRM_EVERY_MS, NOTES_PER_BATCH, SEND_EVERY_MS } from "@/lib/quality/rules";
import { mayStillAct } from "@/lib/safety/may-act";
import { words } from "@/words/areas";
import { standIns } from "@/words/stand-ins";
import { payAfterLineFor } from "./pay-after-line";
import type { AppRoom } from "./types";
import { PAY_AFTER } from "@/lib/booking/now-rules";

/** How often the screen asks where the call stands, near its end (the website's call screen asks as often). */
const ASK_EVERY_SECONDS = 2;
/** A call that is paid for afterwards: how often the screen asks for all of the call, since its end can move at any time (the website's call screen asks as often). */
const PAY_AFTER_ASK_SECONDS = 15;

/** Null for anyone who is not one of the call's two people, whether or not the call exists. Only ever reads. `language`: the asker's. */
export async function roomFor(person: { id: string }, callId: string, now: Date, language: Language = ENGLISH): Promise<AppRoom | null> {
  const page = await gatherCallPage(person.id, callId, now, { sync: false });
  if (!page) return null;
  const { call, role } = page;
  const said = roomSaid(language);
  const ends = endSaid(language);
  const R = said.room;
  // A sentence stands once: what the call's page says too is read from its area ("call", piece 2k), the small
  // pieces every screen has from the apps' own ("app"), and "Close" from where it was first written ("home-calendar").
  const callWords = words(language, "call");
  const appWords = words(language, "app");
  const other = page.otherName ?? (role === "host" ? callWords.customerFirst : R.theHost);
  // A call now that is paid for afterwards (plans/85-call-now-pay-after.md): no fixed length, a 2-minute countdown,
  // and under the clock when the call ends and why, as it stands at this moment.
  const payAfter =
    page.payAfter && page.pricePer15
      ? {
          askSeconds: PAY_AFTER_ASK_SECONDS,
          goneSeconds: PAY_AFTER.goneSeconds,
          running: OLD_APP_CLOCK.running,
          first:
            !call.cancelledAt && !call.safetyEndedAt && now < call.endsAt
              ? payAfterLineFor({ about: await payAfterLive(call, now), role, other, endsAt: call.endsAt.toISOString(), perHour: page.payAfter.perHour, perMinute: page.payAfter.perMinute }, said)
              : null,
        }
      : null;
  return {
    id: call.id,
    role,
    other,
    startsAt: call.startsAt.toISOString(),
    endsAt: call.endsAt.toISOString(),
    opensAt: roomOpensAt(call).toISOString(),
    serverNow: now.toISOString(),
    // The same rule as going in (src/lib/video/enter.ts): also not while the two may no longer act, so that "Join" is
    // never offered for a room nobody can enter (plans/45-phone-apps/09a, decision 6).
    ready: page.state === "room" && roomState(call, now) !== "closed" && (await mayStillAct(call.hostId, call.customerId)),
    // Her note about the customer, to read while she waits: "My notes with Sam" (the area "person"), "this customer"
    // where the name cannot be said, and the date lines of the note written her way (it is only shown here).
    about: role === "host" && page.about?.text ? { title: notesWithSaid(words(language, "person"), page.otherName ?? standIns(language).customer.this, language), text: noteShown(page.about.text, language) } : null,
    watchSeconds: WATCH_SECONDS,
    askEverySeconds: ASK_EVERY_SECONDS,
    countdownSeconds: payAfter ? PAY_AFTER_COUNTDOWN_SECONDS : COUNTDOWN_SECONDS,
    ...(payAfter ? { payAfter } : {}),
    // The pace the website's call screen keeps (src/app/calls/[id]/quality-notes.tsx), from the same numbers.
    quality: { confirmEverySeconds: CONFIRM_EVERY_MS / 1000, sendEverySeconds: SEND_EVERY_MS / 1000, perBatch: NOTES_PER_BATCH },
    words: {
      check: R.check,
      join: R.join,
      joining: R.joining,
      // The words before the clock, for a copy of the app that still puts the two together itself: English halves
      // in every language (see `OLD_APP_CLOCK`). A newer copy says the whole clock line from its own list.
      startsIn: OLD_APP_CLOCK.startsIn,
      timeLeft: OLD_APP_CLOCK.timeLeft,
      endsIn: OLD_APP_CLOCK.endsIn,
      ended: callWords.ended,
      results: R.results,
      oneMoment: appWords.oneMoment,
      disconnected: R.disconnected,
      takenOver: R.takenOverPhone,
      takenOverSmall: R.takenOverSmall,
      useThisPhone: R.useThisPhone,
      // "End call now", its question and its two answers: the areas "ended" and "end-now-terms" (plans/171, piece 2n).
      endNow: ends.ended.button,
      // What the press costs this person, by their role on this call (plans/51-end-call-now.md, decision 18).
      endNowSure: sureSaid(ends.terms, endCostFor({ role, billing: call.billing, pricePer15Cents: call.pricePer15Cents, wholeBookingSaid: page.wholeBookingSaid })),
      endNowSureEarly: sureSaid(ends.terms, endCostFor({ role, billing: call.billing, pricePer15Cents: call.pricePer15Cents, wholeBookingSaid: page.wholeBookingSaid, beforeStart: true })),
      endNowYes: ends.ended.yes,
      endNowNo: ends.ended.no,
      ending: R.ending,
      endFailed: R.endFailed,
      tryAgain: appWords.tryAgain,
      notJoined: say(R.notJoined, { name: other }, language),
      // (In a call now, leaving ends the call 30 seconds later: said also to an app that cannot count them down.)
      left: payAfter ? say(R.leftEndsSoon, { name: other, seconds: PAY_AFTER.goneSeconds }, language) : say(R.left, { name: other }, language),
      otherCameraOff: say(R.otherCameraOff, { name: other }, language),
      sharing: say(R.sharing, { name: other }, language),
      reconnecting: R.reconnecting,
      joinAgain: R.joinAgain,
      cameraWhy: say(R.cameraWhy, { app: APP_NAME, name: other }, language),
      microphoneWhy: say(R.microphoneWhy, { app: APP_NAME, name: other }, language),
      cameraRefused: R.cameraRefused,
      microphoneRefused: R.microphoneRefused,
      microphoneNeeded: R.microphoneNeeded,
      openSettings: R.openSettings,
      allow: R.allow,
      cameraOn: R.cameraOn,
      cameraOff: R.cameraOff,
      microphoneOn: R.microphoneOn,
      microphoneOff: R.microphoneOff,
      turnCamera: R.turnCamera,
      loudspeaker: R.loudspeaker,
      earpiece: R.earpiece,
      leave: R.leave,
      youLeft: payAfter ? say(R.youLeftEnds, { seconds: PAY_AFTER.goneSeconds }, language) : R.youLeft,
      backToCall: R.backToCall,
      timeAdded: R.timeAdded,
      noticeTitle: say(R.noticeTitle, { app: APP_NAME }, language),
      noticeText: R.noticeText,
      noticeWhy: say(R.noticeWhy, { app: APP_NAME }, language),
      chat: R.chat,
      chatNew: R.chatNew,
      chatEmpty: R.chatEmpty,
      chatWrite: R.chatWrite,
      chatSend: R.chatSend,
      chatClose: words(language, "home-calendar").close,
      chatYou: R.chatYou,
      chatNotSent: R.chatNotSent,
    },
  };
}
