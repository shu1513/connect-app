/**
 * The call room for the phone app (plans/45-phone-apps/09-the-call.md): what its screen needs
 * before anyone enters, from the same gathering as the call's page (src/lib/call-page/gather.ts),
 * in the room's own sentences (src/lib/call-page/room-words.ts). The entry pass itself comes from
 * the one join check (src/lib/video/enter.ts).
 *
 * The answer is built field by field. No account id travels, and nothing about the other person
 * beyond the name this person already knows them by.
 */
import "server-only";
import { payAfterLive } from "@/lib/booking/pay-after";
import { gatherCallPage } from "@/lib/call-page/gather";
import { END_WORDS, endCostFor } from "@/lib/call-page/end-words";
import { APP_ROOM_WORDS, PAY_AFTER_COUNTDOWN_SECONDS, PAY_AFTER_ROOM_WORDS, ROOM_WORDS } from "@/lib/call-page/room-words";
import { CALL_WORDS } from "@/lib/call-page/words";
import { roomOpensAt, roomState } from "@/lib/calls";
import { COUNTDOWN_SECONDS, WATCH_SECONDS } from "@/lib/extend/rules";
import { CONFIRM_EVERY_MS, NOTES_PER_BATCH, SEND_EVERY_MS } from "@/lib/quality/rules";
import { mayStillAct } from "@/lib/safety/may-act";
import { payAfterLineFor } from "./pay-after-line";
import type { AppRoom } from "./types";
import { PAY_AFTER } from "@/lib/booking/now-rules";

/** How often the screen asks where the call stands, near its end (the website's call screen asks as often). */
const ASK_EVERY_SECONDS = 2;
/** A call that is paid for afterwards: how often the screen asks for all of the call, since its end can move at any time (the website's call screen asks as often). */
const PAY_AFTER_ASK_SECONDS = 15;

/** Null for anyone who is not one of the call's two people, whether or not the call exists. Only ever reads. */
export async function roomFor(person: { id: string }, callId: string, now: Date): Promise<AppRoom | null> {
  const page = await gatherCallPage(person.id, callId, now, { sync: false });
  if (!page) return null;
  const { call, role } = page;
  const other = page.otherName ?? (role === "host" ? "The customer" : "The host");
  // A call now that is paid for afterwards (plans/85-call-now-pay-after.md): no fixed length, a 2-minute countdown,
  // and under the clock when the call ends and why, as it stands at this moment.
  const payAfter =
    page.payAfter && page.pricePer15
      ? {
          askSeconds: PAY_AFTER_ASK_SECONDS,
          goneSeconds: PAY_AFTER.goneSeconds,
          running: PAY_AFTER_ROOM_WORDS.running,
          first:
            !call.cancelledAt && !call.safetyEndedAt && now < call.endsAt
              ? payAfterLineFor({ about: await payAfterLive(call, now), role, other, endsAt: call.endsAt.toISOString(), per15: page.pricePer15, perMinute: page.payAfter.perMinute })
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
    about: role === "host" && page.about?.text ? { title: CALL_WORDS.aboutTitle(page.otherName ?? "this customer"), text: page.about.text } : null,
    watchSeconds: WATCH_SECONDS,
    askEverySeconds: ASK_EVERY_SECONDS,
    countdownSeconds: payAfter ? PAY_AFTER_COUNTDOWN_SECONDS : COUNTDOWN_SECONDS,
    ...(payAfter ? { payAfter } : {}),
    // The pace the website's call screen keeps (src/app/calls/[id]/quality-notes.tsx), from the same numbers.
    quality: { confirmEverySeconds: CONFIRM_EVERY_MS / 1000, sendEverySeconds: SEND_EVERY_MS / 1000, perBatch: NOTES_PER_BATCH },
    words: {
      check: ROOM_WORDS.check,
      join: ROOM_WORDS.join,
      joining: ROOM_WORDS.joining,
      startsIn: ROOM_WORDS.startsIn,
      timeLeft: ROOM_WORDS.timeLeft,
      endsIn: ROOM_WORDS.endsIn,
      ended: ROOM_WORDS.ended,
      results: ROOM_WORDS.results,
      oneMoment: ROOM_WORDS.oneMoment,
      disconnected: ROOM_WORDS.disconnected,
      takenOver: APP_ROOM_WORDS.takenOver,
      takenOverSmall: ROOM_WORDS.takenOverSmall,
      useThisPhone: APP_ROOM_WORDS.useThisPhone,
      endNow: ROOM_WORDS.endNow,
      // What the press costs this person, by their role on this call (plans/51-end-call-now.md, decision 18).
      endNowSure: END_WORDS.sure(endCostFor({ role, billing: call.billing, pricePer15Cents: call.pricePer15Cents, wholeBookingSaid: page.wholeBookingSaid })),
      endNowSureEarly: END_WORDS.sure(endCostFor({ role, billing: call.billing, pricePer15Cents: call.pricePer15Cents, wholeBookingSaid: page.wholeBookingSaid, beforeStart: true })),
      endNowYes: ROOM_WORDS.endNowYes,
      endNowNo: ROOM_WORDS.endNowNo,
      ending: ROOM_WORDS.ending,
      endFailed: ROOM_WORDS.endFailed,
      tryAgain: ROOM_WORDS.tryAgain,
      notJoined: APP_ROOM_WORDS.notJoined(other),
      // (In a call now, leaving ends the call 30 seconds later: said also to an app that cannot count them down.)
      left: payAfter ? APP_ROOM_WORDS.leftEndsSoon(other, PAY_AFTER.goneSeconds) : APP_ROOM_WORDS.left(other),
      otherCameraOff: APP_ROOM_WORDS.otherCameraOff(other),
      sharing: APP_ROOM_WORDS.sharing(other),
      reconnecting: APP_ROOM_WORDS.reconnecting,
      joinAgain: APP_ROOM_WORDS.joinAgain,
      cameraWhy: APP_ROOM_WORDS.cameraWhy(other),
      microphoneWhy: APP_ROOM_WORDS.microphoneWhy(other),
      cameraRefused: APP_ROOM_WORDS.cameraRefused,
      microphoneRefused: APP_ROOM_WORDS.microphoneRefused,
      microphoneNeeded: ROOM_WORDS.microphoneNeeded,
      openSettings: APP_ROOM_WORDS.openSettings,
      allow: APP_ROOM_WORDS.allow,
      cameraOn: APP_ROOM_WORDS.cameraOn,
      cameraOff: APP_ROOM_WORDS.cameraOff,
      microphoneOn: APP_ROOM_WORDS.microphoneOn,
      microphoneOff: APP_ROOM_WORDS.microphoneOff,
      turnCamera: APP_ROOM_WORDS.turnCamera,
      loudspeaker: APP_ROOM_WORDS.loudspeaker,
      earpiece: APP_ROOM_WORDS.earpiece,
      leave: APP_ROOM_WORDS.leave,
      youLeft: payAfter ? APP_ROOM_WORDS.youLeftEnds(PAY_AFTER.goneSeconds) : APP_ROOM_WORDS.left_,
      backToCall: APP_ROOM_WORDS.backToCall,
      timeAdded: APP_ROOM_WORDS.timeAdded,
      noticeTitle: APP_ROOM_WORDS.noticeTitle,
      noticeText: APP_ROOM_WORDS.noticeText,
      noticeWhy: APP_ROOM_WORDS.noticeWhy,
      chat: APP_ROOM_WORDS.chat,
      chatNew: APP_ROOM_WORDS.chatNew,
      chatEmpty: APP_ROOM_WORDS.chatEmpty,
      chatWrite: APP_ROOM_WORDS.chatWrite,
      chatSend: APP_ROOM_WORDS.chatSend,
      chatClose: APP_ROOM_WORDS.chatClose,
      chatYou: APP_ROOM_WORDS.chatYou,
      chatNotSent: APP_ROOM_WORDS.chatNotSent,
    },
  };
}
