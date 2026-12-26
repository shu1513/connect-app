/**
 * The outside calls of the face check before a call (plans/62-stand-in-hosts.md, part 4, decision 30),
 * kept behind this one small file: Amazon Rekognition (is a live person in front of the camera, and
 * do two faces match) and Stripe (the picture of the face from the host's identity check).
 *
 * Nothing here writes anything down. A picture is held in this server's memory for as long as one
 * check takes, and is never put into the database, a file or a log. Amazon is asked to store no
 * picture: a liveness session is made without a storage bucket and with no audit pictures, so its
 * result comes back as bytes only (Amazon's own notes on CreateFaceLivenessSession).
 *
 * The settings (in .env.local; none is in the code):
 *   FACE_CHECK_AWS_REGION             an Amazon region that offers Face Liveness, for example "us-east-1"
 *   FACE_CHECK_AWS_ACCESS_KEY_ID      a key of an Amazon user that may only call CreateFaceLivenessSession,
 *   FACE_CHECK_AWS_SECRET_ACCESS_KEY  GetFaceLivenessSessionResults and CompareFaces
 *   FACE_CHECK_IDENTITY_POOL_ID       a Cognito identity pool with guest access, whose guest role may only call
 *                                     rekognition:StartFaceLivenessSession. Not a secret: the browser gets its
 *                                     short-lived Amazon keys from it, to send the video straight to Amazon
 *   STRIPE_IDENTITY_KEY               the restricted Stripe key that exists for the age; for the face check it
 *                                     must also be allowed to read the pictures of a check and to make file links
 *   FACE_CHECK_AWS_OPT_OUT_ON         "yes", set by the person who has switched on, in that Amazon account, the opt-out
 *                                     from Amazon using content to improve its AI services. Both notices tell a
 *                                     host that it is on, so no check is made before somebody has said so here
 *   FACE_CHECK_LIVENESS_MIN           the pass mark for "a live person", 0 to 100 (90 if not set)
 *   FACE_CHECK_MATCH_MIN              the pass mark for "the same face", 0 to 100 (90 if not set)
 *
 * The keys have names of their own on purpose: the server never uses Amazon keys that happen to be
 * lying around in its surroundings for something else.
 */
import { CompareFacesCommand, CreateFaceLivenessSessionCommand, GetFaceLivenessSessionResultsCommand, RekognitionClient } from "@aws-sdk/client-rekognition";
import Stripe from "stripe";
import { isDefiniteRefusal } from "@/lib/payments/stripe";
import { identityResults, identityResultsKeyConfigured } from "./identity";

/** What the face check asks of the outside world. The check script hands in pretended ones. */
export type FaceServices = {
  /** Amazon: a new liveness session. Gives its number, which the browser streams the video to. */
  createSession(): Promise<string>;
  /**
   * Amazon: how a session came out. `finished` false while the video is not in (or was never sent); then nothing
   * is decided. `confidence`: how sure Amazon is that a live person was there, 0 to 100. `picture`: one still
   * picture of the face from the video, or null when Amazon has none.
   */
  livenessResult(sessionId: string): Promise<{ finished: boolean; confidence: number; picture: Uint8Array | null }>;
  /**
   * Stripe: the picture of the face from this identity check. "gone": Stripe clearly has none any more (the check or
   * its picture was deleted there), so the host is asked for a new ID check (plans/179, part 2). Null: Stripe would
   * not hand it over for another reason (this key may not read it), which says nothing about the picture: no check
   * can be made just now, and staff are told. Throws when Stripe could not be asked or the picture could not be
   * loaded: that is tried again.
   */
  idPicture(stripeSessionId: string): Promise<Uint8Array | "gone" | null>;
  /**
   * Stripe: whether it clearly no longer has the picture of the face from this identity check. Only the check's own
   * record is read: no link to the picture is made and the picture is not loaded. For the look when a report is saved.
   */
  idPictureLost(stripeSessionId: string): Promise<boolean>;
  /** Amazon: how alike the face in the live picture and the face in the ID picture are, 0 to 100. Null when the two cannot be compared at all (Amazon finds no face in one of them, or the ID picture is too large or not a picture Amazon reads): that is not a failed try. */
  similarity(live: Uint8Array, idPicture: Uint8Array): Promise<number | null>;
};

const setting = (name: string): string => process.env[name]?.trim() ?? "";

/**
 * Whether everything the face check needs is set. While it is not, no check can be made and no agreement to one is
 * taken: a host who is asked for one stays out of her calls, and staff are told (face-check.ts). Staff's switch is
 * the way to let hosts in meanwhile.
 */
export function faceCheckConfigured(): boolean {
  return Boolean(setting("FACE_CHECK_AWS_REGION") && setting("FACE_CHECK_AWS_ACCESS_KEY_ID") && setting("FACE_CHECK_AWS_SECRET_ACCESS_KEY") && setting("FACE_CHECK_IDENTITY_POOL_ID")) && setting("FACE_CHECK_AWS_OPT_OUT_ON") === "yes" && identityResultsKeyConfigured();
}

/** What the browser needs to send the video to Amazon. Neither is a secret. */
export function faceCheckBrowserSettings(): { region: string; identityPoolId: string } {
  return { region: setting("FACE_CHECK_AWS_REGION"), identityPoolId: setting("FACE_CHECK_IDENTITY_POOL_ID") };
}

/** A pass mark from the settings: a number from 0 to 100, or 90 when it is not set or not such a number. */
function mark(name: string): number {
  const value = Number(setting(name) || "90");
  return Number.isFinite(value) && value >= 0 && value <= 100 ? value : 90;
}

/** The two pass marks (decision 36): settings, not code. */
export function passMarks(): { liveness: number; match: number } {
  return { liveness: mark("FACE_CHECK_LIVENESS_MIN"), match: mark("FACE_CHECK_MATCH_MIN") };
}

let client: RekognitionClient | null = null;
function amazon(): RekognitionClient {
  client ??= new RekognitionClient({ region: setting("FACE_CHECK_AWS_REGION"), credentials: { accessKeyId: setting("FACE_CHECK_AWS_ACCESS_KEY_ID"), secretAccessKey: setting("FACE_CHECK_AWS_SECRET_ACCESS_KEY") } });
  return client;
}

const errorName = (error: unknown): string => (error instanceof Error ? error.name : "");

/** The real ones: Amazon Rekognition and Stripe. */
export const amazonAndStripe: FaceServices = {
  async createSession() {
    // No storage bucket and no audit pictures: Amazon keeps no picture for us, and the result comes back as bytes only.
    const made = await amazon().send(new CreateFaceLivenessSessionCommand({ Settings: { AuditImagesLimit: 0 } }));
    if (!made.SessionId) throw new Error("Amazon gave no session.");
    return made.SessionId;
  },

  async livenessResult(sessionId) {
    const result = await amazon().send(new GetFaceLivenessSessionResultsCommand({ SessionId: sessionId }));
    // "CREATED" and "IN_PROGRESS": the video is not in. "EXPIRED" and "FAILED": it never came in whole. None of these is a look at a face.
    if (result.Status !== "SUCCEEDED") return { finished: false, confidence: 0, picture: null };
    return { finished: true, confidence: result.Confidence ?? 0, picture: result.ReferenceImage?.Bytes ?? null };
  },

  async idPicture(stripeSessionId) {
    const stripe = identityResults();
    try {
      const session = await stripe.identity.verificationSessions.retrieve(stripeSessionId, { expand: ["last_verification_report"] });
      // Stripe has deleted this check's personal data, or is deleting it ("redacted", Stripe's own word): the
      // picture is gone, whatever placeholders the check still shows.
      if (session.redaction) return "gone";
      const report = session.last_verification_report;
      // (Not handed out in full: nothing is known about the picture.)
      if (typeof report === "string") return null;
      // The check has no report any more, or its report has no picture of a face: Stripe deleted it.
      const file = report?.selfie?.selfie;
      if (!file) return "gone";
      // A link to the file that works for half a minute, read at once. The picture is never written anywhere.
      const link = await stripe.fileLinks.create({ file, expires_at: Math.floor(Date.now() / 1000) + 30 });
      if (!link.url) throw new Error("Stripe gave no address for the picture.");
      const response = await fetch(link.url);
      // The file is no longer there.
      if (response.status === 404 || response.status === 410) return "gone";
      // Stripe refuses to hand the picture over (another "4xx" answer: this key may not load it): no check can be
      // made, and staff are told. Anything else is "could not be loaded just now": tried again, never taken for
      // "there is none".
      if (response.status >= 400 && response.status < 500) return null;
      if (!response.ok) throw new Error(`Stripe answered ${response.status} for the picture.`);
      return new Uint8Array(await response.arrayBuffer());
    } catch (error) {
      // Stripe knows no such check or file any more: gone. Its other clear "no" (this key may not read it): no check
      // can be made, and staff are told. Anything else (Stripe could not be reached) is not known, and is tried again.
      if (error instanceof Stripe.errors.StripeInvalidRequestError && error.code === "resource_missing") return "gone";
      if (isDefiniteRefusal(error)) return null;
      throw error;
    }
  },

  async idPictureLost(stripeSessionId) {
    try {
      const session = await identityResults().identity.verificationSessions.retrieve(stripeSessionId, { expand: ["last_verification_report"] });
      if (session.redaction) return true;
      const report = session.last_verification_report;
      return typeof report !== "string" && !report?.selfie?.selfie;
    } catch (error) {
      if (error instanceof Stripe.errors.StripeInvalidRequestError && error.code === "resource_missing") return true;
      throw error;
    }
  },

  async similarity(live, idPicture) {
    try {
      const { match } = passMarks();
      const compared = await amazon().send(new CompareFacesCommand({ SourceImage: { Bytes: live }, TargetImage: { Bytes: idPicture }, SimilarityThreshold: match }));
      // Only faces at or above the pass mark are listed: none listed means "not the same face".
      return Math.max(0, ...(compared.FaceMatches ?? []).map((one) => one.Similarity ?? 0));
    } catch (error) {
      // Amazon found no face in one of the two pictures (its own notes on CompareFaces), or cannot read the ID
      // picture at all. The live picture has just been judged to show a live face, so it is the ID picture that
      // cannot be used: nothing can be compared by machine. That must not cost her a try: staff are told instead.
      if (["InvalidParameterException", "ImageTooLargeException", "InvalidImageFormatException"].includes(errorName(error))) return null;
      throw error;
    }
  },
};
