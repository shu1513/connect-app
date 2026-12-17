/**
 * The number on the place "Messages" at the bottom of the app
 * (plans/45-phone-apps/17b-messages-between-two-people.md, decision 2): in how many conversations
 * the other person wrote something this person has not been shown, and how many of Connect's own
 * messages are new (plans/142, rule D). They are the server's numbers;
 * the app only keeps the latest answer above the screens, so the bottom bar can show it.
 *
 * It is asked when the app opens or comes to the front and when one of the five places comes in
 * front (which is also what happens after a conversation's screen is left). It is forgotten when
 * the screens are made anew for another person: nothing of one person's is shown to the next.
 */
import { useSyncExternalStore } from "react";
import type { AppConversationCount } from "../../../src/lib/app-door/types";
import { ask } from "./api";
import { isConversationCount, messagesTotal } from "./conversation-rules";

let count = 0;
/** Every question gets a number; only the answer to the newest one is used. */
let newest = 0;
const listeners = new Set<() => void>();

function set(next: number): void {
  if (next === count) return;
  count = next;
  for (const listener of listeners) listener();
}

/** Asks the server for the number. An answer overtaken by a newer question, or by forgetting, is dropped. */
export async function askMessagesCount(): Promise<void> {
  const mine = ++newest;
  const answer = await ask<AppConversationCount>("/api/app/conversations/count");
  if (mine !== newest) return;
  if (answer.ok && isConversationCount(answer.data)) set(messagesTotal(answer.data));
  // Refused (signed out, messages off for the apps): no number. Not reached: the last one stays.
  else if (!answer.ok && answer.code !== "unreachable") set(0);
}

/** The server said the number in an answer to something else (a stretch reported as shown). */
export function takeMessagesCount(next: number): void {
  newest++;
  set(next);
}

/** No number: the screens are being made anew, or messages are not in the app. An answer still on its way no longer counts. */
export function forgetMessagesCount(): void {
  newest++;
  set(0);
}

export function useMessagesCount(): number {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => count,
  );
}
