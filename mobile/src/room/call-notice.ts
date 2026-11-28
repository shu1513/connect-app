import { PermissionsAndroid, Platform } from "react-native";
import { wantsCallNotice } from "@/lib/during-rules";

/**
 * The notice of a call under way, in the top bar of an Android phone for as long as the person is
 * in the call (plans/45-phone-apps/09b-during-the-call.md, decision 2). It is more than a notice:
 * it is what lets the call go on with the app not at the front. Without it an Android phone takes
 * the microphone from an app that is behind another one, and stops the app's own timers, on
 * which the call's connection depends (the video kit keeps saying "still here" to the video
 * service on a timer). Touching the notice brings the app back to the front.
 *
 * It is the one thing `react-native-background-actions` is here for: a service "of the
 * microphone kind" that keeps the app's own code running. An iPhone needs none of it (there the
 * app is allowed to keep sound going in the background, in `app.json`), so on an iPhone nothing
 * here runs and the package is never loaded.
 *
 * It is put up while the app is on the screen (the phone refuses it otherwise), and only if the
 * app may use the microphone (the phone refuses a notice of this kind without it). If the phone
 * refuses, the call goes on as it is: only while the app is in front.
 */

/** One thing after the other: a notice that is still being put up is only taken down once it is up. */
let last: Promise<void> = Promise.resolve();

/** Runs for as long as the notice is up, and does nothing: its being there is what keeps the app's code running. */
const untilTakenDown = () => new Promise<void>(() => {});

export function showCallNotice(words: { title: string; text: string }): void {
  if (Platform.OS !== "android") return;
  last = last
    .then(async () => {
      const microphoneAllowed = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
      if (!wantsCallNotice({ platform: Platform.OS, microphoneAllowed })) return;
      const { default: notice } = await import("react-native-background-actions");
      // (No address to open: a touch brings the app back as it is, on the call's screen. The picture is the app's own one-colour mark.)
      await notice.start(untilTakenDown, { taskName: "ConnectCall", taskTitle: words.title, taskDesc: words.text, taskIcon: { name: "ic_launcher_monochrome", type: "mipmap" }, color: "#c2410c", foregroundServiceType: ["microphone"] });
    })
    .catch(() => {});
}

export function hideCallNotice(): void {
  if (Platform.OS !== "android") return;
  last = last
    .then(async () => {
      const { default: notice } = await import("react-native-background-actions");
      if (notice.isRunning()) await notice.stop();
    })
    .catch(() => {});
}
