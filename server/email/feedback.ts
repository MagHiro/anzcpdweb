import { and, asc, eq, gt, gte, inArray, lte, notExists, sql } from "drizzle-orm";
import { auditLogs, bookings, classes, classFeedbackResponses, emailOutbox, settings } from "@/db/schema";
import { classFeedbackPath } from "@/lib/class-feedback";
import { getDb, type Database } from "@/lib/db";
import { getServerEnv } from "@/lib/env";
import { automaticFeedbackStatuses, canInviteClassFeedback, eligibleFeedbackBooking, feedbackBookingEmail, feedbackClassEnded } from "@/server/feedback/service";
import { formatEventSchedule, type EventSchedule } from "./event-schedule";

const type = "CLASS_FEEDBACK";
const hour = 60 * 60 * 1000;
const recoveryWindow = 24 * hour;

export type FeedbackInvitation = { classId: string; manual: boolean };

export type ClassFeedbackMessage = {
  type: typeof type;
  email: string;
  name: string;
  classTitle: string;
  schedule: EventSchedule;
  url: string;
};

export function feedbackMessageFor(
  participant: { email: string; name: string },
  activity: Pick<typeof classes.$inferSelect, "id" | "title" | "startAt" | "endAt" | "timezone">,
): ClassFeedbackMessage {
  return { type, ...participant, classTitle: activity.title, schedule: formatEventSchedule(activity), url: new URL(classFeedbackPath(activity.id), getServerEnv().APP_URL).href };
}

function automaticFeedbackDue(db: Pick<Database, "select">, now: Date) {
  const rollout = db.select({ startedAt: sql`(${settings.value} #>> '{}')::timestamptz` }).from(settings).where(eq(settings.key, "class_feedback_rollout"));
  return and(
    eq(classes.automaticFeedbackEmail, true), inArray(classes.status, automaticFeedbackStatuses),
    gte(classes.endAt, rollout), lte(classes.endAt, new Date(now.getTime() - hour)),
    gt(classes.endAt, new Date(now.getTime() - hour - recoveryWindow)),
    sql`coalesce(${bookings.confirmedAt}, ${bookings.createdAt}) <= ${classes.endAt} + interval '1 hour'`,
  );
}

function noFeedbackResponse(db: Pick<Database, "select">) {
  return notExists(db.select({ classId: classFeedbackResponses.classId }).from(classFeedbackResponses)
    .where(and(eq(classFeedbackResponses.classId, classes.id), eq(classFeedbackResponses.email, feedbackBookingEmail))));
}

const feedbackDedupeKey = sql<string>`'class-feedback:' || ${classes.id} || ':' || ${feedbackBookingEmail}`;

async function queueInvitations(db: Pick<Database, "select" | "selectDistinctOn" | "insert">, now: Date, manualClassId?: string) {
  const manual = manualClassId !== undefined;
  const existingInvitation = db.select({ id: emailOutbox.id }).from(emailOutbox).where(eq(emailOutbox.dedupeKey, feedbackDedupeKey));
  const recipients = await db.selectDistinctOn([classes.id, feedbackBookingEmail], { classId: classes.id, email: feedbackBookingEmail, dedupeKey: feedbackDedupeKey })
    .from(classes).innerJoin(bookings, eq(bookings.classId, classes.id))
    .where(and(eligibleFeedbackBooking, noFeedbackResponse(db), manual
      ? and(eq(classes.id, manualClassId), feedbackClassEnded(now))
      : and(automaticFeedbackDue(db, now), notExists(existingInvitation))))
    .orderBy(classes.id, feedbackBookingEmail);

  let queued = 0;
  for (let offset = 0; offset < recipients.length; offset += 500) {
    const batch = db.insert(emailOutbox).values(recipients.slice(offset, offset + 500).map(({ classId, email, dedupeKey }) => ({
      dedupeKey, messageType: type, recipientEmail: email, payload: { classId, manual } satisfies FeedbackInvitation,
    })));
    const inserted = await (manual ? batch.onConflictDoUpdate({
      target: emailOutbox.dedupeKey,
      // A manual send can take over an automatic invitation that hasn't been sent yet.
      set: { payload: sql`excluded.payload`, status: "PENDING", nextAttemptAt: now, lastError: null, updatedAt: now },
      setWhere: and(inArray(emailOutbox.status, ["PENDING", "FAILED"]), sql`${emailOutbox.payload}->>'manual' = 'false'`),
    }) : batch.onConflictDoNothing({ target: emailOutbox.dedupeKey })).returning({ id: emailOutbox.id });
    queued += inserted.length;
  }
  return queued;
}

export function enqueueAutomaticFeedback(now = new Date()) {
  return queueInvitations(getDb(), now);
}

export async function enqueueManualFeedback(classId: string, actorUserId: string, now = new Date()) {
  return getDb().transaction(async tx => {
    const [activity] = await tx.select({ endAt: classes.endAt, status: classes.status }).from(classes).where(eq(classes.id, classId)).for("share");
    if (!activity || !canInviteClassFeedback(activity, now)) return null;
    const queued = await queueInvitations(tx, now, classId);
    if (queued) await tx.insert(auditLogs).values({ actorUserId, action: "CLASS_FEEDBACK_QUEUED", entityType: "class", entityId: classId, metadata: { queued } });
    return queued;
  });
}

export async function refreshFeedbackInvitation(invitation: FeedbackInvitation, email: string, now = new Date()) {
  const db = getDb();
  const [row] = await db.select({ activity: classes, name: bookings.fullName }).from(classes).innerJoin(bookings, eq(bookings.classId, classes.id))
    .where(and(eq(classes.id, invitation.classId), eq(feedbackBookingEmail, email), eligibleFeedbackBooking, noFeedbackResponse(db),
      invitation.manual ? feedbackClassEnded(now) : automaticFeedbackDue(db, now)))
    .orderBy(asc(bookings.createdAt), asc(bookings.id)).limit(1);
  return row ? feedbackMessageFor({ email, name: row.name }, row.activity) : null;
}
