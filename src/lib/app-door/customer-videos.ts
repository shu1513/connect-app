/**
 * A customer's newest videos, for the phone apps (plans/166-a-customers-videos-for-his-host.md, part 2). The row is
 * the website's own (`rowFor`: who is shown it, and what stands in it); here each video gets its small picture
 * inside the same answer, so the app asks once, with its own sign-in, and no address holds a video's number.
 */
import { eq } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { customerOf, rowFor, type VideosAsk } from "@/lib/customer-videos/shown";
import { CUSTOMER_VIDEOS_WORDS } from "@/lib/home/customer-videos";
import { NAMELESS, shownName } from "@/lib/people/people-words";
import { smallVideoPicture } from "@/lib/posts/picture";
import type { YouTubeReader } from "@/lib/posts/youtube";
import type { AppCustomerVideos } from "./types";

/** What everyone gets who is shown nothing: the same, whatever the reason. */
export const NO_CUSTOMER_VIDEOS: AppCustomerVideos = { title: "", videos: [] };

export async function appCustomerVideos(
  hostId: string,
  ask: VideosAsk,
  now: Date,
  options: { /** His name as the asker's list of people has it (someone who was also her host is known there by his host name). */ name?: string; reader?: YouTubeReader; pictureOf?: (key: string) => Promise<Buffer | null> } = {},
): Promise<AppCustomerVideos> {
  const row = await rowFor(hostId, ask, now, { reader: options.reader });
  if (row.length === 0) return NO_CUSTOMER_VIDEOS;
  // The row is hers to see, so the customer is one of hers: his name stands over it ("Sam's newest videos"), as
  // the apps are sent a name everywhere (a name with an email address in it is not shown). On the screen about a
  // person it is the name that screen has for him; beside a call, where he is her customer, his own.
  const customerId = options.name === undefined ? await customerOf(hostId, ask) : null;
  const [customer] = options.name !== undefined ? [{ name: options.name }] : customerId ? await db.select({ name: schema.user.name }).from(schema.user).where(eq(schema.user.id, customerId)) : [];
  if (!customer) return NO_CUSTOMER_VIDEOS;
  const pictureOf = options.pictureOf ?? ((key: string) => smallVideoPicture("youtube", key));
  // The pictures side by side: each waits for the network at most as long as one alone would. A picture that did
  // not come leaves its video in the row, with no picture.
  const pictures = await Promise.all(row.map((video) => pictureOf(video.key).catch(() => null)));
  return { title: CUSTOMER_VIDEOS_WORDS.title(shownName(customer.name) ?? NAMELESS.customer.name), videos: row.map((video, place) => ({ ...video, picture: pictures[place]?.toString("base64") ?? null })) };
}
