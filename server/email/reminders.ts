import { and, eq, gt, inArray, lte } from "drizzle-orm";
import { bookings, classes, emailOutbox } from "@/db/schema";
import { getDb } from "@/lib/db";
import { formatEventSchedule, type EventSchedule } from "./event-schedule";

export type EventReminderMessage = {
  type: "EVENT_REMINDER";
  bookingId: string;
  eventStartAt: string;
  daysBefore: 1 | 3;
  manual?: boolean;
  email: string;
  name: string;
  classTitle: string;
  schedule: EventSchedule;
  deliveryFormat: "ONLINE" | "IN_PERSON" | "HYBRID";
  meetingLink?: string;
  venueName?: string;
  venueAddress?: string;
};

const hour = 60 * 60 * 1000;
const activeBookings = ["CONFIRMED", "PARTIALLY_REFUNDED"] as const;
const activeClasses = ["PUBLISHED", "SOLD_OUT"] as const;

export function reminderIsDue(startAt: Date, daysBefore: 1 | 3, now: Date) {
  const due = startAt.getTime() - daysBefore * 24 * hour;
  // One-hour recovery window; never send old reminders after an extended outage.
  return now.getTime() >= due && now.getTime() < due + hour;
}

export function messageFor(
  booking: Pick<typeof bookings.$inferSelect, "id" | "email" | "fullName">,
  activity: Pick<typeof classes.$inferSelect, "title" | "startAt" | "endAt" | "timezone" | "deliveryFormat" | "meetingLink" | "venueName" | "venueAddress">,
  daysBefore: 1 | 3,
): EventReminderMessage {
  return {
    type: "EVENT_REMINDER", bookingId: booking.id, eventStartAt: activity.startAt.toISOString(), daysBefore,
    email: booking.email, name: booking.fullName, classTitle: activity.title,
    schedule: formatEventSchedule(activity),
    deliveryFormat: activity.deliveryFormat, meetingLink: activity.meetingLink ?? undefined,
    venueName: activity.venueName ?? undefined, venueAddress: activity.venueAddress ?? undefined,
  };
}

export async function enqueueEventReminders(now = new Date()) {
  const db = getDb();
  let queued = 0;
  for (const daysBefore of [3, 1] as const) {
    const rows = await db.select({ booking: bookings, activity: classes }).from(bookings)
      .innerJoin(classes, eq(bookings.classId, classes.id))
      .where(and(inArray(bookings.status, activeBookings), inArray(classes.status, activeClasses),
        gt(classes.startAt, new Date(now.getTime() + daysBefore * 24 * hour - hour)),
        lte(classes.startAt, new Date(now.getTime() + daysBefore * 24 * hour))));
    for (const { booking, activity } of rows) {
      const message = messageFor(booking, activity, daysBefore);
      const inserted = await db.insert(emailOutbox).values({
        dedupeKey: `event-reminder:${booking.id}:${activity.startAt.toISOString()}:${daysBefore}`,
        messageType: message.type, recipientEmail: message.email, payload: message,
      }).onConflictDoNothing({ target: emailOutbox.dedupeKey }).returning({ id: emailOutbox.id });
      queued += inserted.length;
    }
  }
  return queued;
}

// Recheck on every delivery/retry so cancellations, rescheduling and link edits are respected.
export async function refreshEventReminder(message: EventReminderMessage, now = new Date()) {
  const [row] = await getDb().select({ booking: bookings, activity: classes }).from(bookings)
    .innerJoin(classes, eq(bookings.classId, classes.id)).where(eq(bookings.id, message.bookingId)).limit(1);
  if (!row || !activeBookings.includes(row.booking.status as typeof activeBookings[number]) ||
    !activeClasses.includes(row.activity.status as typeof activeClasses[number]) ||
    row.activity.startAt.toISOString() !== message.eventStartAt || row.activity.startAt <= now) return null;
  // A queued reminder can wait beyond the scheduling window. Drop the older
  // three-day reminder once the one-day reminder is due to avoid duplicates.
  const remaining = row.activity.startAt.getTime() - now.getTime();
  if (!message.manual && (remaining > message.daysBefore * 24 * hour || (message.daysBefore === 3 && remaining <= 24 * hour))) return null;
  return { ...messageFor(row.booking, row.activity, message.daysBefore), ...(message.manual ? { manual: true } : {}) };
}
