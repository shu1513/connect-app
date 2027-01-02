import * as ImagePicker from "expo-image-picker";
import { useFocusEffect } from "expo-router";
import * as SecureStore from "expo-secure-store";
import * as WebBrowser from "expo-web-browser";
import { useCallback, useRef, useState } from "react";
import { AppState, Platform, Switch, Text, View } from "react-native";
import { askAt } from "@/ui/ask-box";
import type { AppHostingDone, AppHostingPhoto, AppPhotoTikTokDone } from "../../../src/lib/app-door/types";
import { ask, askWithFile, unreachable } from "@/lib/api";
import { slideAddress, slideBody } from "@/lib/customer-videos-rules";
import { useWatch } from "@/lib/here";
import { useLanguage, useWords } from "@/lib/language";
import { bytesOf, consentKey, kindOfPicture, pictureForm, saidYes, tikTokStart } from "@/lib/hosting-rules";
import { useOpening, useStart } from "@/lib/opening";
import { forgetPhotos } from "@/lib/photos";
import { Photo } from "@/ui/photo";
import { BackLink, Button, Card, Loading, Notice, Page, Problem, QuietLink, Title, Words } from "@/ui/pieces";
import { Sentence } from "@/ui/sentence";
import { useColors } from "@/ui/theme";
import { APP_NAME } from "../../../src/lib/home/app-name";
import { say } from "../../../src/lib/home/say";

/**
 * What a photo screen shows, found in the answer it reads: the photo part (null when this person
 * has none on this screen), the sentence for a paused account where the answer carries one, the
 * name whose first letter stands in for a missing photo, and what to say when there is no photo
 * part.
 */
export type PhotoShown = { photo: AppHostingPhoto | null; paused: string | null; name: string; none: string };

/**
 * The try the person is at TikTok for, if any (the server's id of it). Kept here, not in one screen, because the
 * way back from TikTok's page can open the other photo screen (the Account's in place of the Hosting one): whichever
 * screen the person is on when they are back asks what became of it, once.
 */
let atTikTok: {
  tryId: string;
  /** Who pressed the button: nobody else's sign-in ever asks about this try. */
  owner: string;
  /** The question under way. Both photo screens can be open at once: the second gets the first one's answer. */
  asking: ReturnType<typeof ask<AppPhotoTikTokDone>> | null;
  /** How often the server has said that the picture is still being fetched or checked. */
  waits: number;
} | null = null;
/** A picture that is still being fetched or checked is asked about again this often, for two minutes at most (the server gives a try no longer). */
const ASK_AGAIN_MS = 4000;
const ASK_AGAIN_TIMES = 30;

/**
 * A person's photo: from the phone's own pictures or its camera, from a connected Instagram,
 * YouTube or TikTok account where the server offers that, updated, removed; and, for someone with no host profile,
 * the accounts they have connected, each with "Unlink". (TikTok's picture
 * needs a sign-in at TikTok each time: its page is opened in the phone's browser sheet, and what
 * became of the try is asked of the server once the person is back in the app.) One screen for two people: a host
 * (plans/45-phone-apps/14-becoming-a-host.md, third piece) and someone with no host profile
 * (plans/45-phone-apps/18-the-account-page.md). Each is told which answer to read (`from`, and
 * `pick` to find the photo part in it) and which addresses a step is sent to (`to`).
 *
 * The picture is sent as the phone hands it over: the app does not shrink or change it. (An
 * iPhone hands every chosen picture over as a JPEG; what kind it is, is read from its bytes.)
 * The server makes its own copy and has it checked before anyone sees it, and says in one
 * sentence what became of the try. Before the first photo is sent, or taken from an account,
 * the app asks once: the server's words on who looks at it, and why.
 *
 * The few sentences the app says by itself are in the reader's language (the area "photo"; plans/171, piece 3f).
 * Four small ones stand in another area already and are read from there: "Not now" (the app's own), "Remove" and
 * "We could not tell whether that was done. …" ("My cards"), and "Unlink Instagram @anna" for a screen reader
 * (the accounts').
 */
export function PhotoScreen({ from, pick, to, onBack, saidFirst = null }: { /** A sentence to open with: what the step that led here had to say. */ saidFirst?: string | null; from: string; /** Null for an answer that is not whole. Must be the same function each time the screen is drawn. */ pick: (data: unknown) => PhotoShown | null; to: { upload: string; remove: string; instagram: string | null; youtube?: string | null; /** Where a sign-in at TikTok is started, and where its try is asked about afterwards. */ tiktok?: { start: string; done: string } | null; /** Where "Unlink" beside a connected account is sent, on the screen that has it (the Account's). */ disconnect?: (id: string) => string }; onBack: () => void }) {
  const colors = useColors();
  const language = useLanguage();
  const own = useWords("photo");
  const cards = useWords("cards");
  const notNow = useWords("app").notNow;
  const unlinkSays = useWords("accounts").unlinkSays;
  /** Said when a step's answer cannot be read, or never came: it may have been done or not. */
  const NOT_KNOWN = cards.app.notKnown;
  /** Said when the phone's own picture chooser or camera could not hand a picture over. Nothing was sent. */
  const NO_PICTURE = own.app.noPicture;
  /** Said when the person left this screen (or signed out) while the phone was still getting the picture ready. */
  const LEFT = own.app.left;
  const NO_TIKTOK = own.app.noTikTok;
  const NO_CAMERA = say(own.app.noCamera, { app: APP_NAME }, language);
  const { refresh: askOpening } = useOpening();
  const me = useStart()?.me ?? null;
  const watch = useWatch();
  const [page, setPage] = useState<PhotoShown | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState<string | null>(saidFirst);
  const [busy, setBusy] = useState<string | null>(null);
  const newest = useRef(0);
  /** Whether this screen is the one in front, and its timer for asking about a TikTok try again. */
  const focused = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const read = useCallback(async (): Promise<boolean> => {
    const mine = ++newest.current;
    const answer = await ask<unknown>(from);
    if (mine !== newest.current) return true;
    const shown = answer.ok ? pick(answer.data) : null;
    if (shown) {
      setPage(shown);
      setProblem(null);
      return true;
    }
    setProblem(answer.ok ? unreachable() : answer.message);
    if (!answer.ok && answer.code !== "unreachable") void askOpening();
    return false;
  }, [askOpening, from, pick]);

  /**
   * Back from TikTok: the server's sentence about that try (nothing when the photo was taken), and everything read
   * again. The try is forgotten only once the server has answered with how it ended: with no connection it is asked
   * about again on the next visit, and while the picture is still being fetched or checked, every few seconds.
   * Says whether it read the page (false: there was nothing to ask, and the page is the caller's to read).
   */
  const backFromTikTok = useCallback(
    async function back(): Promise<boolean> {
      const mine = atTikTok;
      const done = to.tiktok?.done;
      if (!mine || !done) return false;
      // Somebody else is signed in on this phone by now: the try is not theirs to ask about.
      if (mine.owner !== me?.id) {
        atTikTok = null;
        return false;
      }
      const asking = (mine.asking ??= ask<AppPhotoTikTokDone>(done, { body: { tryId: mine.tryId } }));
      const answer = await asking;
      if (mine.asking === asking) mine.asking = null;
      const unreachable = !answer.ok && answer.code === "unreachable";
      const again = answer.ok && answer.data?.again === true && mine.waits < ASK_AGAIN_TIMES;
      if (atTikTok === mine && !unreachable && !again) atTikTok = null;
      forgetPhotos();
      await read();
      if (again) {
        // Nothing is said meanwhile. Asked again by the screen the person is looking at, and only by one timer.
        if (atTikTok === mine && focused.current && !timer.current) {
          mine.waits += 1;
          timer.current = setTimeout(() => {
            timer.current = null;
            void back();
          }, ASK_AGAIN_MS);
        }
        return true;
      }
      setSaid(answer.ok ? (typeof answer.data?.said === "string" ? answer.data.said : NOT_KNOWN) : unreachable ? NOT_KNOWN : answer.message);
      return true;
    },
    [me?.id, read, to, NOT_KNOWN],
  );

  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      // This screen may have been opened (or come back to) while a try is at TikTok: by the link on the page TikTok's
      // sign-in ends on, most likely. An iPhone's browser sheet is closed if it is still up; the try is asked about
      // here. With nothing to ask, the page is read as always.
      if (atTikTok && Platform.OS === "ios") void Promise.resolve(WebBrowser.dismissBrowser()).catch(() => {});
      void backFromTikTok().then((asked) => (asked ? undefined : read()));
      // An Android phone shows TikTok's page on top of the app, in the app's own window (`createTask: false` below),
      // so the app is in front again only when that page was closed: leaving for a moment, to read a code from
      // TikTok in Messages say, and coming back shows TikTok's page again and ends nothing. (An iPhone's sheet is
      // part of the app. There the step itself waits for the sheet to close.)
      const listener = AppState.addEventListener("change", (now) => {
        if (now === "active" && atTikTok && Platform.OS !== "ios") void backFromTikTok();
      });
      return () => {
        focused.current = false;
        if (timer.current) clearTimeout(timer.current);
        timer.current = null;
        listener.remove();
      };
    }, [read, backFromTikTok]),
  );

  /** The yes to having the photo checked by the companies the server names: asked once for this person on this phone. */
  async function agreed(photo: AppHostingPhoto): Promise<boolean> {
    if (!me) return false;
    const key = consentKey(me.id);
    if (saidYes(await SecureStore.getItemAsync(key).catch(() => null), me.id)) return true;
    const yes = await new Promise<boolean>((resolve) =>
      askAt(photo.consent.title, photo.consent.words, [
        { text: photo.consent.no, style: "cancel", onPress: () => resolve(false) },
        { text: photo.consent.agree, onPress: () => resolve(true) },
      ]),
    );
    if (yes) await SecureStore.setItemAsync(key, me.id).catch(() => {});
    return yes;
  }

  /** One step: what it sends, the server's sentence about it, and everything read again. */
  async function step(key: string, photo: AppHostingPhoto, needsYes: boolean, work: (still: () => boolean) => Promise<{ ok: true; said: string | null } | { ok: false; unreachable: boolean; message: string } | null>) {
    if (busy) return;
    setBusy(key);
    // The visit this press was made in. The yes, and a picture chosen, belong to the person who was on this screen
    // then: once they have left it (or signed out, which leaves it too), nothing of it is sent any more.
    const still = watch();
    // (What the last step said stays until this one has something to say: a chooser that is closed says nothing.)
    if (needsYes && (!(await agreed(photo)) || !still())) {
      setBusy(null);
      return;
    }
    const outcome = await work(still);
    if (outcome === null) {
      // Nothing was sent (no picture was chosen): the screen stays as it is.
      setBusy(null);
      return;
    }
    // An answer that cannot be read, or that never came, is "not known": a try counts from its start, so another
    // press could use up a second one. A refusal is the server's own sentence.
    const words = outcome.ok ? (outcome.said ?? NOT_KNOWN) : outcome.unreachable ? NOT_KNOWN : outcome.message;
    // A new photo has a new id; whatever picture the app held for the old one is dropped.
    forgetPhotos();
    if (!(await read())) setPage(null);
    setSaid(words);
    setBusy(null);
  }

  const sent = (answer: Awaited<ReturnType<typeof ask<AppHostingDone>>>) =>
    answer.ok ? ({ ok: true, said: typeof answer.data?.said === "string" ? answer.data.said : null } as const) : ({ ok: false, unreachable: answer.code === "unreachable", message: answer.message } as const);

  /** Lets the person choose or take one picture, and sends it as it is. */
  async function upload(photo: AppHostingPhoto, source: "pictures" | "camera") {
    await step("upload", photo, true, async (still) => {
      // The picture as the phone has it: not cut, not made smaller. (An iPhone's own kind of picture is handed over as a JPEG.)
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], allowsEditing: false, quality: 1, base64: true, exif: false, preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible };
      let picked: ImagePicker.ImagePickerResult;
      try {
        if (source === "camera") {
          const may = await ImagePicker.requestCameraPermissionsAsync();
          if (!may.granted) return { ok: false, unreachable: false, message: NO_CAMERA };
          picked = await ImagePicker.launchCameraAsync(options);
        } else picked = await ImagePicker.launchImageLibraryAsync(options);
      } catch {
        return { ok: false, unreachable: false, message: NO_PICTURE };
      }
      if (picked.canceled) return null;
      const asset = picked.assets[0];
      const bytes = asset?.base64 ? bytesOf(asset.base64) : null;
      if (!bytes) return { ok: false, unreachable: false, message: NO_PICTURE };
      // Getting a large picture ready can take the phone a while. If the person has left meanwhile, it is not sent:
      // it would go under whoever is signed in by now.
      if (!still()) return { ok: false, unreachable: false, message: LEFT };
      return sent(await askWithFile<AppHostingDone>(to.upload, pictureForm(bytes, kindOfPicture(bytes) ?? asset.mimeType ?? "")));
    });
  }

  /**
   * "Use my TikTok photo": the server starts the try and names TikTok's sign-in page, which opens in the phone's
   * browser sheet. Only ever an address of TikTok's own. On an iPhone the step waits until the sheet is closed; an
   * Android phone comes back to the app by itself, and the question about the try is asked then.
   */
  async function tiktok(photo: AppHostingPhoto, start: string) {
    await step("tiktok", photo, true, async (still) => {
      const owner = me?.id;
      if (!owner) return null;
      const answer = await ask<unknown>(start, { body: {} });
      if (!answer.ok) return { ok: false, unreachable: answer.code === "unreachable", message: answer.message };
      const started = tikTokStart(answer.data);
      if (!started) return { ok: true, said: null };
      if ("said" in started) return { ok: true, said: started.said };
      atTikTok = { tryId: started.tryId, owner, asking: null, waits: 0 };
      // The person left meanwhile: nothing is opened, and the try is ended by asking about it.
      let opened = still();
      if (opened) {
        // Only ever the phone's browser sheet, never its ordinary browser: the app must know when the page is closed.
        // (An iPhone answers when the sheet is closed; an Android phone as soon as the page is open.)
        // On Android in the app's own window, not a second one: see the note where the app's return is listened for.
        opened = await WebBrowser.openBrowserAsync(started.url, { createTask: false }).then(
          () => true,
          () => false,
        );
      }
      if (!opened || Platform.OS === "ios") await backFromTikTok();
      if (!opened && still()) setSaid(NO_TIKTOK);
      // What the try came to is said by `backFromTikTok`, now or when the person is back: the step itself says nothing.
      return null;
    });
  }

  const photo = page?.photo ?? null;
  if (!page || !photo) {
    return (
      <Page>
        <BackLink onBack={onBack} />
        <Title>{own.title}</Title>
        {said ? <Notice>{said}</Notice> : null}
        {page ? <Words>{page.none}</Words> : problem ? <Problem words={problem} onRetry={() => void read()} /> : <Loading />}
      </Page>
    );
  }

  const off = busy !== null || Boolean(page.paused);
  const instagram = to.instagram;
  const youtube = to.youtube ?? null;
  const tiktokTo = to.tiktok ?? null;
  const remove = () =>
    askAt(photo.title, own.app.removeAsk, [
      { text: notNow, style: "cancel" },
      { text: photo.remove ?? cards.remove, style: "destructive", onPress: () => void step("remove", photo, false, async () => sent(await ask<AppHostingDone>(to.remove, { body: {} }))) },
    ]);

  // The accounts someone with no host profile has connected, each with "Unlink" (plans/137-disconnect-an-account.md).
  // Asked first, with the server's question ("Unlink Instagram?") and the account under it. A photo taken from
  // that account goes with it, which the server then says; otherwise it says nothing, and the account's line is gone.
  // Still there beside a locked photo, as on the website. "Unlink" is small underlined words at the end of the
  // account's line, as on the website, and not a button: taking away is the quiet thing on this screen.
  const toDisconnect = to.disconnect;
  const disconnect = (one: { id: string; name: string; disconnect: string; ask: string }, address: string) =>
    askAt(one.ask, one.name, [
      { text: notNow, style: "cancel" },
      { text: one.disconnect, style: "destructive", onPress: () => void step(`disconnect:${one.id}`, photo, false, async () => sent(await ask<AppHostingDone>(address, { body: {} }))) },
    ]);
  const connected = photo.accounts ?? [];
  const accounts =
    toDisconnect && connected.length > 0 ? (
      <Card>
        {connected.map((one) => (
          <View key={one.id}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Words>{one.name}</Words>
              </View>
              <QuietLink label={one.disconnect} says={one.says ?? say(unlinkSays, { account: one.name }, language)} busy={busy === `disconnect:${one.id}`} disabled={off} onPress={() => disconnect(one, toDisconnect(one.id))} />
            </View>
            {/* "Show my YouTube videos" (plans/205-one-videos-slide.md; plans/166, rules 1 to 3): beside the linked channel, the label, and one line while it is on. */}
            {one.hostVideos ? (
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 44 }}>
                <Text style={{ flex: 1, fontSize: 16, lineHeight: 22, color: colors.text }}>{one.hostVideos.label}</Text>
                <Switch
                  accessibilityLabel={one.hostVideos.label}
                  value={one.hostVideos.on}
                  disabled={busy !== null}
                  onValueChange={(on) => void step(`host-videos:${one.id}`, photo, false, async () => sent(await ask<AppHostingDone>(slideAddress(one.id), { body: slideBody(one.hostVideos!, on) })))}
                  trackColor={{ false: colors.edge, true: colors.good }}
                />
              </View>
            ) : null}
            {(one.hostVideos?.words ?? []).map((line) => (
              <Words key={line} soft>
                {line}
              </Words>
            ))}
          </View>
        ))}
      </Card>
    ) : null;

  return (
    <Page said={said}>
      <BackLink onBack={onBack} />
      <Title>{photo.title}</Title>
      {page.paused ? <Notice>{page.paused}</Notice> : null}
      {said ? <Notice>{said}</Notice> : null}
      {problem ? <Problem words={problem} onRetry={() => void read()} /> : null}
      {photo.locked ? (
        <>
          <Words>{photo.locked}</Words>
          {/* Still said with the photo locked: who sees the accounts the person has connected (plans/132). */}
          {photo.intro ? <Words soft>{photo.intro}</Words> : null}
          {accounts}
        </>
      ) : (
        <>
          {photo.intro ? <Words soft>{photo.intro}</Words> : null}
          <Card>
            {/* The photo, and to its right where it came from and "Remove" (the founder, 16 December 2026): small underlined words, not a button of its own. */}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
              <Photo photoId={photo.id} name={page.name || me?.name || ""} />
              <View style={{ flex: 1 }}>
                {photo.from.length > 0 ? <Sentence parts={photo.from} /> : null}
                {photo.remove ? <QuietLink label={photo.remove} busy={busy === "remove"} disabled={off} onPress={remove} /> : null}
              </View>
            </View>
          </Card>
          {photo.upload ? (
            <Card>
              <Words>{photo.upload.label}</Words>
              <Button label={photo.upload.fromPictures} busy={busy === "upload"} disabled={off} onPress={() => void upload(photo, "pictures")} />
              <Button label={photo.upload.fromCamera} kind="plain" disabled={off} onPress={() => void upload(photo, "camera")} />
            </Card>
          ) : null}
          {/* Only where the server offers it: a button for each connected account that can give a picture now. */}
          {photo.instagram && instagram ? <Button label={photo.instagram} kind="plain" busy={busy === "instagram"} disabled={off} onPress={() => void step("instagram", photo, true, async () => sent(await ask<AppHostingDone>(instagram, { body: {}, slow: true })))} /> : null}
          {photo.youtube && youtube ? <Button label={photo.youtube} kind="plain" busy={busy === "youtube"} disabled={off} onPress={() => void step("youtube", photo, true, async () => sent(await ask<AppHostingDone>(youtube, { body: {}, slow: true })))} /> : null}
          {photo.tiktok && tiktokTo ? <Button label={photo.tiktok} kind="plain" busy={busy === "tiktok"} disabled={off} onPress={() => void tiktok(photo, tiktokTo.start)} /> : null}
          {/* (With the TikTok button there, the one line the server still sends is for apps from before the button.) */}
          {(photo.tiktok && tiktokTo ? [] : photo.elsewhere).map((line) => (
            <Words key={line}>{line}</Words>
          ))}
          {photo.after ? <Words soft>{photo.after}</Words> : null}
          {accounts}
        </>
      )}
    </Page>
  );
}
