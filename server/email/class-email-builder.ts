import { and, asc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { bookings, classes, classResources } from "@/db/schema";
import { MAX_PDF_BATCH_FILES } from "@/lib/class-resource-limits";
import { getDb } from "@/lib/db";
import { getServerEnv } from "@/lib/env";
import { formatDateTime, makePublicBookingReference } from "@/lib/utils";
import { materialAttachments } from "./resource-attachments";

const attachmentIds = z.array(z.uuid()).max(MAX_PDF_BATCH_FILES).refine(ids => new Set(ids).size === ids.length);
const fullWidth = z.boolean().default(false);
const message = z.object({ subject: z.string().trim().min(1).max(240), html: z.string().trim().min(1).max(750_000), attachmentIds, fullWidth, widthPercentage: z.number().min(1).max(100).optional() });
export const classEmailBuilderRequest = z.discriminatedUnion("action", [
  z.object({ action: z.literal("save"), subject: z.string().trim().max(240), design: z.object({ body: z.object({ rows: z.array(z.unknown()) }).passthrough() }).passthrough(), attachmentIds, fullWidth }),
  message.extend({ action: z.literal("test"), email: z.email().max(254) }),
  message.extend({ action: z.literal("send"), campaignId: z.uuid(), recipientCount: z.number().int().positive() }),
]);

export const activeClassBookings = (classId: string) => and(eq(bookings.classId, classId), inArray(bookings.status, ["CONFIRMED", "PARTIALLY_REFUNDED"]));

export async function classEmailRecipients(classId: string, db: Pick<ReturnType<typeof getDb>, "select"> = getDb()) {
  const rows = await db.select({ id: bookings.id, email: bookings.email, fullName: bookings.fullName }).from(bookings)
    .where(activeClassBookings(classId)).orderBy(asc(bookings.createdAt), asc(bookings.id));
  return [...new Map(rows.map(row => {
    const email = row.email.trim().toLowerCase();
    return [email, { ...row, email }];
  })).values()];
}

export function classEmailValues(activity: typeof classes.$inferSelect) {
  const location = [activity.venueName, activity.venueAddress].filter(Boolean).join(", ");
  return {
    "class:title": activity.title,
    "class:startDate": formatDateTime(activity.startAt, activity.timezone),
    "class:endDate": formatDateTime(activity.endAt, activity.timezone),
    "class:timezone": activity.timezone,
    "class:location": [activity.deliveryFormat !== "ONLINE" && (location || "Venue to be confirmed"), activity.deliveryFormat !== "IN_PERSON" && "Online"].filter(Boolean).join(" · "),
    "class:url": new URL(`/classes/${encodeURIComponent(activity.slug)}`, getServerEnv().APP_URL).href,
  };
}

export function classEmailParticipantValues(participant: { id: string; email: string; fullName: string }) {
  return {
    "participant:firstName": participant.fullName.trim().split(/\s+/)[0],
    "participant:fullName": participant.fullName,
    "participant:email": participant.email,
    "participant:bookingReference": makePublicBookingReference(participant.id),
    "participant:bookingsUrl": new URL("/account/bookings", getServerEnv().APP_URL).href,
  };
}

export async function classEmailAttachments(classId: string, ids: string[]) {
  if (!ids.length) return [];
  const resources = await getDb().select().from(classResources).where(and(eq(classResources.classId, classId),
    eq(classResources.kind, "MATERIAL"), eq(classResources.published, true), inArray(classResources.id, ids)));
  const byId = new Map(resources.map(resource => [resource.id, resource]));
  const selected = ids.map(id => byId.get(id));
  if (!selected.every(resource => resource !== undefined)) throw new Error("Choose published PDFs from this class.");
  return materialAttachments(selected);
}
