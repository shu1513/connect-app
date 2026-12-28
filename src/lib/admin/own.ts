import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { isOwn } from "./levels";

/**
 * "Nobody acts on themselves" (plans/178-admin-for-a-support-team.md, part 3), for the steps that name a report, a
 * membership or a contribution's payment and not a person: whether the member of staff who presses is one of its
 * two people. Something that is not found is nobody's own: the step itself then says that it was not found. A number
 * that is not written the usual way is refused as if it were one's own: the database reads other spellings of the
 * same number, and this look must never be weaker than the step it guards.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A report this member of staff made, or one about them. */
export async function isOwnReport(adminId: string, reportId: string): Promise<boolean> {
  if (!UUID.test(reportId)) return true;
  const [report] = await db.select({ reporterId: schema.reports.reporterId, reportedId: schema.reports.reportedId }).from(schema.reports).where(eq(schema.reports.id, reportId));
  return Boolean(report) && isOwn(adminId, report.reporterId, report.reportedId);
}

/** A membership this member of staff has, as its host or as its member. */
export async function isOwnMembership(adminId: string, membershipId: string): Promise<boolean> {
  if (!UUID.test(membershipId)) return true;
  const [membership] = await db.select({ hostId: schema.memberships.hostId, customerId: schema.memberships.customerId }).from(schema.memberships).where(eq(schema.memberships.id, membershipId));
  return Boolean(membership) && isOwn(adminId, membership.hostId, membership.customerId);
}

/** A payment of a contribution or tip, with its two people and what was given back of it so far. Null when there is none. */
export async function contributionPaymentPeople(paymentId: string): Promise<{ hostId: string; contributorId: string; refundedCents: number; /** The money of the payment: a tip's is the money of its call (plans/182, part 8). */ currency: string } | null> {
  if (!UUID.test(paymentId)) return null;
  const [row] = await db
    .select({ hostId: schema.contributions.hostId, contributorId: schema.contributions.contributorId, refundedCents: schema.contributionPayments.refundedCents, currency: schema.contributionPayments.currency })
    .from(schema.contributionPayments)
    .innerJoin(schema.contributions, eq(schema.contributions.id, schema.contributionPayments.contributionId))
    .where(eq(schema.contributionPayments.id, paymentId));
  return row ?? null;
}

/** A text post this member of staff wrote as a host. */
export async function isOwnTextPost(adminId: string, postId: string): Promise<boolean> {
  if (!UUID.test(postId)) return true;
  const [post] = await db.select({ userId: schema.textPosts.userId }).from(schema.textPosts).where(eq(schema.textPosts.id, postId));
  return Boolean(post) && isOwn(adminId, post.userId);
}

/** A post of a project this member of staff runs as a host. */
export async function isOwnProjectPost(adminId: string, postId: string): Promise<boolean> {
  if (!UUID.test(postId)) return true;
  const [post] = await db
    .select({ hostId: schema.projects.hostId })
    .from(schema.projectPosts)
    .innerJoin(schema.projects, eq(schema.projects.id, schema.projectPosts.projectId))
    .where(eq(schema.projectPosts.id, postId));
  return Boolean(post) && isOwn(adminId, post.hostId);
}

/** A picture this member of staff uploaded as a host. */
export async function isOwnPicture(adminId: string, pictureId: string): Promise<boolean> {
  if (!UUID.test(pictureId)) return true;
  const [picture] = await db.select({ hostId: schema.projectPictures.hostId }).from(schema.projectPictures).where(eq(schema.projectPictures.id, pictureId));
  return Boolean(picture) && isOwn(adminId, picture.hostId);
}

/** A refund request on a call this member of staff was in. */
export async function isOwnRefundRequest(adminId: string, requestId: string): Promise<boolean> {
  if (!UUID.test(requestId)) return true;
  const [request] = await db
    .select({ hostId: schema.calls.hostId, customerId: schema.calls.customerId })
    .from(schema.refundRequests)
    .innerJoin(schema.calls, eq(schema.calls.id, schema.refundRequests.callId))
    .where(eq(schema.refundRequests.id, requestId));
  return Boolean(request) && isOwn(adminId, request.hostId, request.customerId);
}
