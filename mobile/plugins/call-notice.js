/**
 * What an Android phone needs so that a call goes on while the app is not at the front
 * (plans/45-phone-apps/09b-during-the-call.md, decision 2): the notice of a call under way, which
 * the app puts up for as long as the person is in a call (src/room/call-notice.ts).
 *
 * The notice is a "foreground service" of the package `react-native-background-actions`. That
 * package names its service without saying of which kind it is, and since Android 14 a phone
 * refuses a service that does not. So three things are written into the app's settings here:
 *
 * 1. The service is "of the microphone kind": the sound of a call is what it is for. (Not of the
 *    camera kind: with the app behind another one the camera is switched off.)
 * 2. The permissions that go with a service of that kind.
 * 3. The permission to show a notice at all, which a phone with Android 13 or later asks the
 *    person for (the app asks once, at "Join").
 *
 * The folder `android/` is made fresh by Expo each time, so the lines are added here, as Expo
 * makes it, and never by hand. An iPhone needs none of this: it is told in `app.json` that the
 * app may keep sound going in the background.
 */
const { AndroidConfig, withAndroidManifest } = require("expo/config-plugins");

const SERVICE = "com.asterinet.react.bgactions.RNBackgroundActionsTask";
const PERMISSIONS = ["android.permission.FOREGROUND_SERVICE", "android.permission.FOREGROUND_SERVICE_MICROPHONE", "android.permission.POST_NOTIFICATIONS"];

module.exports = function withCallNotice(config) {
  return withAndroidManifest(config, (made) => {
    AndroidConfig.Permissions.ensurePermissions(made.modResults, PERMISSIONS);
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(made.modResults);
    // Written once, however often this runs. (The package's own entry for the same service is joined with this one when the app is built.)
    const others = (application.service ?? []).filter((service) => service.$?.["android:name"] !== SERVICE);
    application.service = [...others, { $: { "android:name": SERVICE, "android:foregroundServiceType": "microphone", "android:exported": "false" } }];
    return made;
  });
};
