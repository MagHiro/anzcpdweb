import { and, asc, eq, inArray, lte, ne, sql } from "drizzle-orm";
import { bookings, classes, classFeedbackResponses, user } from "@/db/schema";
import { getDb, type Database } from "@/lib/db";
import type { ClassFeedbackAnswers } from "@/lib/class-feedback";

export const automaticFeedbackStatuses = ["PUBLISHED", "SOLD_OUT", "COMPLETED"] as const;
const feedbackClassStatuses = [...automaticFeedbackStatuses, "ARCHIVED"] as const;
export const feedbackBookingEmail = sql<string>`lower(trim(${bookings.email}))`;

export const eligibleFeedbackBooking = and(
  inArray(bookings.status, ["CONFIRMED", "PARTIALLY_REFUNDED"]), ne(bookings.attendance, "ABSENT"),
);

export function feedbackClassEnded(now = new Date()) {
  return and(inArray(classes.status, feedbackClassStatuses), lte(classes.endAt, now));
}

export function canInviteClassFeedback(activity: Pick<typeof classes.$inferSelect, "status" | "endAt">, now = new Date()) {
  return feedbackClassStatuses.some(status => status === activity.status) && activity.endAt <= now;
}

function participantQuery(db: Pick<Database, "select">, classId: string, userId: string) {
  return db.select({ bookingId: bookings.id, email: feedbackBookingEmail, classTitle: classes.title })
    .from(bookings)
    .innerJoin(classes, eq(classes.id, bookings.classId))
    .innerJoin(user, and(eq(user.id, userId), eq(user.emailVerified, true), eq(sql`lower(trim(${user.email}))`, feedbackBookingEmail)))
    .where(and(eq(classes.id, classId), feedbackClassEnded(), eligibleFeedbackBooking))
    .orderBy(asc(bookings.createdAt), asc(bookings.id)).limit(1);
}

export async function getParticipantFeedback(classId: string, userId: string) {
  const db = getDb();
  const [participant] = await participantQuery(db, classId, userId);
  if (!participant) return null;
  const [response] = await db.select({ submittedAt: classFeedbackResponses.submittedAt }).from(classFeedbackResponses)
    .where(and(eq(classFeedbackResponses.classId, classId), eq(classFeedbackResponses.email, participant.email)));
  return { ...participant, submitted: Boolean(response) };
}

export async function submitClassFeedback(classId: string, userId: string, answers: ClassFeedbackAnswers) {
  return getDb().transaction(async tx => {
    const [participant] = await participantQuery(tx, classId, userId).for("share");
    if (!participant) return false;
    await tx.insert(classFeedbackResponses).values({ classId, bookingId: participant.bookingId, email: participant.email, answers })
      .onConflictDoNothing();
    return true;
  });
}
