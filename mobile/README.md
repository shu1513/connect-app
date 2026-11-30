# The Connect phone app

One set of code that makes the iPhone app and the Android app (React Native with Expo). It is a
project of its own inside the Connect repository: its own libraries, its own checks. The website
does not depend on it, and its plan is `plans/45-phone-apps-the-build.md`.

The app shows what the server says. No price, fee or rule lives in it: the server decides, each
time, through the addresses under `/api/app/` (`src/lib/app-door/` on the server).

## The checks

```bash
npm ci
npm run lint
npm run typecheck
npm test
```

The same four run on GitHub for every pull request (the job "Phone app, lint, types, tests").

## Trying it on the Android test phone on this Mac

Nothing here needs a store account. It needs Android Studio (installed) and the test phone named
`ConnectTest`.

1. The settings for a test build go in `mobile/.env.local` (never in the repository):

   ```
   EXPO_PUBLIC_SERVER_URL=http://localhost:3310
   EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_…   (the website's own test key)
   ```

   `EXPO_PUBLIC_SERVER_URL` is the website the app talks to: the one running on this Mac. A real
   app is built with the real address instead.

   A build for a store is also given `EXPO_PUBLIC_STORE_PAGE`: the address of the app's own page
   in that store. The "Please update" screen then has a button that opens it. Without it (as long
   as the app is in no store) that screen says in one sentence that the new version is not in the
   store yet.

2. Start the test phone, and let it reach this Mac's website and the app's own code server:

   ```bash
   ~/Library/Android/sdk/emulator/emulator -avd ConnectTest
   ~/Library/Android/sdk/platform-tools/adb reverse tcp:3310 tcp:3310
   ~/Library/Android/sdk/platform-tools/adb reverse tcp:8081 tcp:8081
   ```

3. Build the test app and put it on the phone (the first build takes about eight minutes):

   ```bash
   export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
   export ANDROID_HOME=~/Library/Android/sdk
   npx expo run:android
   ```

   The folders `android/` and `ios/` are made fresh by this and are never kept in the repository.

4. The first time, Android asks whether the app may find devices on the local network. A test
   build needs that to reach this Mac: allow it. A build for the store must not ask for it.

In a test build, the Account place has two test screens: "Check the kits" (each kit the app stands
on proves it is alive on this phone) and "The look" (every shared piece of the look on one page).

A test build's tool for looking at network traffic is switched off
(`plugins/quiet-test-build.js`): it would copy every request, with the sign-in in its header, to
the code server on this Mac.

## Trying it as a store build would be made

The everyday test build above loads its code from this Mac as it runs. A store build carries its
code inside, made smaller and checked harder, and some faults only show there. To try one on the
test phone:

1. Make the Android project fresh. This throws away the folder `android/` and makes it again,
   and it applies `plugins/stripe-store-build.js` (without it a store build stops twice on parts
   of Stripe's kit that Connect does not use):

   ```bash
   npx expo prebuild --platform android --no-install --clean
   ```

2. Only for this trial, on this Mac: a store build refuses plain `http`, and the website on this
   Mac is plain `http`. Two things let the trial through, and both are for the trial only:
   in the fresh file `android/app/src/main/AndroidManifest.xml`, add
   `android:usesCleartextTraffic="true"` to the `<application` line; and build with
   `EXPO_PUBLIC_TEST_SCREENS=1`, which puts the two test screens in and lets the app itself use a
   plain address.

3. Build it and put it on the phone:

   ```bash
   (cd android && EXPO_PUBLIC_TEST_SCREENS=1 ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a)
   ```

   ```bash
   ~/Library/Android/sdk/platform-tools/adb install -r android/app/build/outputs/apk/release/app-release.apk
   ```

4. **When the trial is over, delete the folder** (`rm -rf android`). It holds the change made by
   hand and a copy of the app's code with the test screens in, and a later build in the same
   folder could reuse both.

A build for a store is always made from a fresh folder and **without**
`EXPO_PUBLIC_TEST_SCREENS`. In such a build the two test screens cannot be opened at all, by a
button or by a link, and the app sends nothing to a server whose address is not `https`.

After changing a file, the everyday test build shows the change by itself, as long as the code
server was started plainly (`npx expo start --dev-client`). Started with `CI=1` it does not watch
the files, and the phone keeps showing the old code.

## Trying a card and the ID check

Both use Stripe in test mode, with the website's own test keys. Nothing is ever charged.

- **A card.** Ask a host who charges for a call. Stripe's sheet takes Stripe's published test
  cards: `4242 4242 4242 4242` is saved at once, `4000 0025 0000 3155` asks for the bank's
  approval first (a test page with "Complete" and "Fail"), `4000 0000 0000 0002` is refused.
  Any date in the future, any three digits, any ZIP code. A host on this Mac's test database can
  only be asked for a paid call when she is marked as able to be paid (see
  `scripts/app-booking-check.ts`, which does that for its own hosts).
- **The ID check** opens Stripe's page in the phone's browser. The first time, the test
  phone's browser shows Google's own first screen; press through it once by hand.

## Trying a call

A call needs two people: the app on the test phone as one, and the website in a browser on this
Mac as the other (the same room). The test phone's camera shows a made-up moving picture.

- The first time, the app asks for the camera and the microphone: allow both.
- **Pictures of the call screen are black, on purpose** (nobody should be able to record a
  call with the phone's own tools). To look at the screen while trying it, add
  `EXPO_PUBLIC_CALL_PICTURES=1` to `mobile/.env.local` and start the code server again with
  `--clear`. Only a test build obeys this; a build for a store never does.
- A database used for checking collects old calls. If "Join call" takes very long, mark them
  as closed: the server steps out of every room a person could still be in before it lets
  them into another. **Only ever on a database made for checking.** Look first at which
  database you are on (`select current_database();` must show a name ending in `_check`),
  and only then run `update calls set closed_at = now() where closed_at is null;`. On any
  other database that statement would close every open call.

## Trying notifications

Connect has no project at the outside service (Expo's) and no Apple or Google account yet, so no
notification can really be delivered. What can be tried on this Mac:

- **The test screen "Notifications"** (Account, "Test screens"): how things stand on this phone,
  the two ways the app asks for permission, and buttons that make the phone show a notification
  by itself five seconds later (leave the app or lock the phone after the press). With the id of
  a row of `phone_notices` typed in, a touch asks the server where it leads.
- **A test build registers a made-up address** in place of a real one, so registering, touching
  and signing out run against the server. Any other copy of the app registers nothing.
- **An iPhone simulator can be handed a pretend push** from outside the app, which is the
  nearest thing to a real delivery: `xcrun simctl push booted app.connect.mobile payload.json`,
  with the notice's id under `"body": { "notice": "…" }` beside `"aps"`.

When the accounts exist, three things are switched on together: fetching the real address in
`src/lib/phone-notices.ts` (`addressOfThisPhone`), `enableRemoteNotifications` in `app.json`, and
`PHONE_NOTICES=on` on the server (plans/45-phone-apps/12-notifications.md).

## The iPhone

The iPhone app is built from the same code, on this Mac (Xcode 26.4 or later is needed; this Mac
has it since 27 November 2026). Stripe's iPhone kit needs "dynamic frameworks", which
`expo-build-properties` sets in `app.json`.

1. Make the iPhone project fresh, then build it and open it in a simulator (the first build takes
   a while):

   ```bash
   npx expo prebuild --platform ios --clean --no-install
   LANG=en_US.UTF-8 npx expo run:ios --device "iPhone 18 Pro" --no-bundler
   ```

2. Start the code server (`npx expo start --dev-client`) and point the app at it:

   ```bash
   xcrun simctl openurl booted "exp+connect://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081"
   ```

The simulator reaches this Mac's website at `localhost` by itself. It has no camera: the preview
is black, and video itself can only be seen on a real iPhone. Its screen reader cannot be run
either; the Mac's Accessibility Inspector reads each screen's labels.

## An answer may only grow

Until a copy of the app is in a store, the app and the server change together, and an answer's
shape may change freely. **From the first copy in a store on, an answer may only grow:**

- a part of an answer that an older copy reads must stay, with the same meaning;
- a new part must be one an older copy can do without;
- or the oldest version still allowed is raised in the same step (the founder's switch "the oldest
  version of the app still allowed"), so that no copy is left reading an answer it cannot use.

Whatever the oldest version is, a copy that has become too old must still get out of a call: the
screen after "End call now", the report form and its sending, and "Block" stay answered (they are
marked `safety` in the server's gate).

**What holds the rule.** `scripts/app-sweep-check.ts` (in the main folder) reads every answer the
app can read and hands each to the app's own reader for it, the `is…` functions in
`src/lib/*-rules.ts`. It loads those readers from one folder, named at its top (`READERS`).

**On the day the first store build is made:**

1. Copy the app's readers as they are that day, **all of them, those for the answers to presses
   too** (`src/lib/*-rules.ts`, without the tests), into `src/oldest-copy/`. The folder sits at the
   same depth as `src/lib/` on purpose: a few readers read shared files of the server by a path
   that counts folders upwards, and from a folder at another depth they would not be found.
2. Point `READERS` in `scripts/app-sweep-check.ts` at `../mobile/src/oldest-copy`.
3. Point the part scripts that hand a press's answer to a reader at the same folder (today
   `scripts/app-conversations-check.ts`), and write down which other presses that copy depends on.

From then on every answer the oldest copy depends on is read with that copy's own readers. When the
oldest version allowed is raised, the folder is replaced by the readers of the new oldest copy.

## Known limits

- **Signing out on Android, in one rare moment.** The library that keeps the sign-in in the phone's
  secure store (`expo-secure-store`) does not report, on Android, when the phone failed to write to
  its storage. If that happens at the very moment someone presses "Sign out", and the app is closed
  in the same second, the person could be signed in again when the app is next opened. The server
  is told about the sign-out all the same, as soon as that request has its turn. Looked at on 30
  November 2026: 58.0.3, the version in use, is the newest one its makers have published, so there
  is no fix to take. The library is not mended by hand. Look again whenever Expo is updated; a
  newer version is taken only after it was seen to report a failed write on the test phone.

## What is not decided yet

- The app's lasting identity in the stores (`app.connect.mobile` in `app.json` is a stand-in).
- The app's icon and opening picture (the template's are still in `assets/`).

Both are on the founder's list in part 20 of the plan
(`plans/45-phone-apps/20-the-whole-journey.md`).
