import { useRoomContext } from "@livekit/react-native";
import { type Participant, RoomEvent } from "livekit-client";
import { useEffect } from "react";
import type { AppRoom } from "../../../src/lib/app-door/types";
import { tell } from "@/lib/api";
import { newConnectionId, nextBatch, putBack, withNote, type QualityNote } from "@/lib/during-rules";

/**
 * Notes the video service's grade for each person's connection, as this phone sees it: when the
 * person joins, at every change, and about twice a minute in between ("still reporting"). Sends
 * them in small batches in the background (plans/45-phone-apps/09b-during-the-call.md, decision
 * 3), exactly as the website's call screen does (src/app/calls/[id]/quality-notes.tsx), to that
 * address's twin for the app. They are evidence for a refund, never for a charge. It shows
 * nothing, and the call never waits for it.
 */
export function QualityNotes({ callId, pace, serverNow }: { callId: string; pace: AppRoom["quality"]; /** The server's clock, as the call's screen carries it on. */ serverNow: () => number }) {
  const room = useRoomContext();
  const { confirmEverySeconds, sendEverySeconds, perBatch } = pace;
  useEffect(() => {
    const path = `/api/app/calls/${callId}/quality`;
    // One name per connection of this person to the room; the notes are numbered within it.
    const connectionId = newConnectionId();
    let seq = 0;
    let queue: QualityNote[] = [];

    const note = (participant: Participant) => {
      queue = withNote(queue, { about: participant.isLocal ? "me" : "other", grade: String(participant.connectionQuality), seenAt: Math.round(serverNow()), seq: seq++ });
    };
    const noteEveryone = () => {
      if (room.state !== "connected") return;
      note(room.localParticipant);
      room.remoteParticipants.forEach((participant) => note(participant));
    };
    const onChange = (_quality: unknown, participant: Participant) => note(participant);

    const send = (leaving: boolean) => {
      if (queue.length === 0) return;
      const { batch, rest } = nextBatch(queue, perBatch);
      queue = rest;
      void tell(path, { connectionId, notes: batch }).then((arrived) => {
        // Not delivered (a stumble in this person's own connection, most likely): it goes again with the next sending.
        // The server counts a note once however often it arrives.
        if (!arrived && !leaving) queue = putBack(queue, batch);
      });
    };

    room.on(RoomEvent.Connected, noteEveryone);
    room.on(RoomEvent.Reconnected, noteEveryone);
    room.on(RoomEvent.ParticipantConnected, note);
    room.on(RoomEvent.ConnectionQualityChanged, onChange);
    noteEveryone();
    const confirming = setInterval(noteEveryone, confirmEverySeconds * 1000);
    const sending = setInterval(() => send(false), sendEverySeconds * 1000);
    return () => {
      room.off(RoomEvent.Connected, noteEveryone);
      room.off(RoomEvent.Reconnected, noteEveryone);
      room.off(RoomEvent.ParticipantConnected, note);
      room.off(RoomEvent.ConnectionQualityChanged, onChange);
      clearInterval(confirming);
      clearInterval(sending);
      // On leaving, everything still waiting goes out, batch after batch: after a stretch of bad connection there is
      // more than one batch, and those are the notes that matter most.
      while (queue.length > 0) send(true);
    };
  }, [room, callId, serverNow, confirmEverySeconds, sendEverySeconds, perBatch]);
  return null;
}
