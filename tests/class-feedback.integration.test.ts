import { randomUUID } from "node:crypto";
import { and, eq, inArray, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { auditLogs, bookings, categories, classes, classFeedbackResponses, countries, emailOutbox, settings, user } from "@/db/schema";
import { classFeedbackSchema } from "@/lib/class-feedback";
import { getDb } from "@/lib/db";
import { enqueueAutomaticFeedback, enqueueManualFeedback, refreshFeedbackInvitation } from "@/server/email/feedback";
import { renderMessage } from "@/server/email/render";
import { getParticipantFeedback, submitClassFeedback } from "@/server/feedback/service";
import { getAdminTestimonials, getPublishedTestimonials, setTestimonialPublication } from "@/server/feedback/testimonials";

describe.skipIf(!process.env.DATABASE_URL)("class feedback", () => {
  const classIds: string[] = [];
  const userIds: string[] = [];
  const hour = 60 * 60 * 1000;
  let db: ReturnType<typeof getDb>;
  let categoryId: string;
  let rollout: Date;
  let adminId: string;

  beforeAll(async () => {
    db = getDb();
    await db.insert(countries).values({ code: "AU", name: "Australia", currency: "AUD", identifierType: "MARN", identifierLabel: "MARN", cpdUnitType: "POINTS", defaultTimezone: "Australia/Sydney", description: "Test" }).onConflictDoNothing();
    const [category] = await db.insert(categories).values({ slug: randomUUID(), name: "Feedback tests", country: "AU" }).returning();
    categoryId = category.id;
    const [setting] = await db.select().from(settings).where(eq(settings.key, "class_feedback_rollout"));
    rollout = new Date(String(setting.value));
    adminId = await account(`${randomUUID()}@example.com`, true, "ADMIN");
  });

  afterAll(async () => {
    for (const id of classIds) await db.delete(emailOutbox).where(like(emailOutbox.dedupeKey, `class-feedback:${id}:%`));
    if (classIds.length) {
      await db.delete(auditLogs).where(and(eq(auditLogs.action, "CLASS_FEEDBACK_QUEUED"), inArray(auditLogs.entityId, classIds)));
      await db.delete(auditLogs).where(and(eq(auditLogs.actorUserId, adminId), inArray(auditLogs.action, ["TESTIMONIAL_PUBLISHED", "TESTIMONIAL_UNPUBLISHED"])));
      await db.delete(classFeedbackResponses).where(inArray(classFeedbackResponses.classId, classIds));
      await db.delete(bookings).where(inArray(bookings.classId, classIds));
      await db.delete(classes).where(inArray(classes.id, classIds));
    }
    if (userIds.length) await db.delete(user).where(inArray(user.id, userIds));
    if (categoryId) await db.delete(categories).where(eq(categories.id, categoryId));
  });

  async function account(email: string, emailVerified: boolean, role: "CUSTOMER" | "ADMIN" = "CUSTOMER") {
    const id = randomUUID();
    await db.insert(user).values({ id, name: "Feedback user", email, emailVerified, role });
    userIds.push(id);
    return id;
  }

  async function createClass(endAt: Date, overrides: Partial<typeof classes.$inferInsert> = {}) {
    const startAt = new Date(endAt.getTime() - 2 * hour);
    const [activity] = await db.insert(classes).values({
      title: "Feedback workshop", slug: randomUUID(), country: "AU", categoryId, shortDescription: "Test", fullDescription: "Test",
      startAt, endAt, bookingOpensAt: new Date(startAt.getTime() - hour), bookingClosesAt: startAt,
      timezone: "Australia/Sydney", deliveryFormat: "ONLINE", priceMinorUnits: 0, currency: "AUD", unlimitedCapacity: true, status: "PUBLISHED", ...overrides,
    }).returning();
    classIds.push(activity.id);
    return activity;
  }

  async function book(activity: typeof classes.$inferSelect, email: string, overrides: Partial<typeof bookings.$inferInsert> = {}) {
    await db.insert(bookings).values({
      classId: activity.id, fullName: "Alex Participant", email, country: "AU", status: "CONFIRMED", amountSnapshot: 0,
      currencySnapshot: "AUD", classTitleSnapshot: activity.title, timezoneSnapshot: activity.timezone,
      termsAcceptedAt: activity.startAt, refundPolicyAcceptedAt: activity.startAt, confirmedAt: activity.startAt, idempotencyKey: randomUUID(), ...overrides,
    });
  }

  it("queues one invitation per email at the one-hour mark, skips pre-launch and ineligible classes, and rechecks at delivery", async () => {
    const endAt = new Date(rollout.getTime() + hour);
    const due = new Date(endAt.getTime() + hour);
    const activity = await createClass(endAt);
    const historical = await createClass(new Date(rollout.getTime() - hour / 2), { status: "COMPLETED" });
    const disabled = await createClass(endAt, { automaticFeedbackEmail: false });
    const cancelled = await createClass(endAt, { status: "CANCELLED" });
    const email = `${randomUUID()}@example.com`;
    await book(activity, email);
    await book(activity, ` ${email.toUpperCase()} `, { status: "PARTIALLY_REFUNDED" });
    await book(activity, "absent@example.com", { attendance: "ABSENT" });
    await book(activity, "refunded@example.com", { status: "REFUNDED" });
    await book(historical, email);
    await book(disabled, email);
    await book(cancelled, email);
    expect(activity.automaticFeedbackEmail).toBe(true);
    expect(await enqueueAutomaticFeedback(new Date(due.getTime() - 1))).toBe(0);
    const attempts = await Promise.all([enqueueAutomaticFeedback(due), enqueueAutomaticFeedback(due)]);
    expect(attempts[0] + attempts[1]).toBe(1);
    const [invitation] = await db.select().from(emailOutbox).where(eq(emailOutbox.dedupeKey, `class-feedback:${activity.id}:${email}`));
    expect(invitation).toMatchObject({ recipientEmail: email, payload: { classId: activity.id, manual: false } });
    const message = await refreshFeedbackInvitation({ classId: activity.id, manual: false }, email, due);
    expect(message?.url).toContain(`/feedback/${activity.id}`);
    const rendered = await renderMessage(message!);
    for (const content of [rendered.html, rendered.text]) {
      expect(content).toContain("Starts:");
      expect(content).toContain("Ends:");
      expect(content).toContain("info@anzmigrationacademy.com");
    }
    await db.update(classes).set({ automaticFeedbackEmail: false }).where(eq(classes.id, activity.id));
    expect(await refreshFeedbackInvitation({ classId: activity.id, manual: false }, email, due)).toBeNull();
    expect(await enqueueManualFeedback(activity.id, adminId, due)).toBe(1);
    expect(await enqueueManualFeedback(activity.id, adminId, due)).toBe(0);
    expect(await refreshFeedbackInvitation({ classId: activity.id, manual: true }, email, due)).not.toBeNull();
    expect(await enqueueManualFeedback(historical.id, adminId, due)).toBe(1);
    expect(await enqueueManualFeedback(cancelled.id, adminId, due)).toBeNull();
  });

  it("requires the verified booking email, accepts guest bookings, and preserves the first response", async () => {
    const activity = await createClass(new Date(Date.now() - hour), { status: "COMPLETED" });
    const email = `${randomUUID()}@example.com`;
    const matching = await account(email, false);
    const different = await account(`${randomUUID()}@example.com`, true);
    await book(activity, ` ${email.toUpperCase()} `, { userId: different });
    const answers = classFeedbackSchema.parse({ satisfaction: "Satisfied", usefulness: "Very useful", presenter: "Excellent", attendAgain: "Yes", likedMost: "  Clear examples.  " });
    expect(await submitClassFeedback(activity.id, different, answers)).toBe(false);
    expect(await submitClassFeedback(activity.id, matching, answers)).toBe(false);
    await db.update(user).set({ emailVerified: true }).where(eq(user.id, matching));
    expect(await getParticipantFeedback(activity.id, matching)).toMatchObject({ submitted: false });
    expect(await submitClassFeedback(activity.id, matching, answers)).toBe(true);
    expect(await submitClassFeedback(activity.id, matching, { ...answers, likedMost: "Overwrite" })).toBe(true);
    expect(await getParticipantFeedback(activity.id, matching)).toMatchObject({ submitted: true });
    const [response] = await db.select().from(classFeedbackResponses).where(eq(classFeedbackResponses.classId, activity.id));
    expect(response).toMatchObject({ email, answers: { likedMost: "Clear examples.", length: "" } });
    expect(await enqueueManualFeedback(activity.id, adminId)).toBe(0);
  });

  it("publishes only the selected comment and rating with attribution, and removes it on request", async () => {
    const activity = await createClass(new Date(Date.now() - hour), { title: `Testimonial workshop ${randomUUID()}` });
    const email = `${randomUUID()}@example.com`;
    const blankEmail = `${randomUUID()}@example.com`;
    await book(activity, email);
    await book(activity, blankEmail);
    const answers = classFeedbackSchema.parse({
      satisfaction: "Satisfied", usefulness: "Very useful", presenter: "Excellent", attendAgain: "Yes",
      likedMost: "Private answer", otherComments: "  A practical workshop.  ",
    });
    const participantId = await account(email, true);
    await submitClassFeedback(activity.id, participantId, answers);
    await submitClassFeedback(activity.id, await account(blankEmail, true), { ...answers, otherComments: " \t\n " });
    const responses = await db.select().from(classFeedbackResponses).where(eq(classFeedbackResponses.classId, activity.id));
    const bookingId = responses.find(response => response.email === email)!.bookingId;
    const blankBookingId = responses.find(response => response.email === blankEmail)!.bookingId;
    const publicQuotes = async () => (await getPublishedTestimonials()).filter(quote => quote.className === activity.title);
    const adminQuotes = async () => (await getAdminTestimonials()).filter(quote => quote.classId === activity.id);

    expect(await publicQuotes()).toEqual([]);
    expect(await adminQuotes()).toMatchObject([{ bookingId, publishedAt: null, content: { stars: 4, quote: "A practical workshop." } }]);
    expect(await setTestimonialPublication(activity.id, blankBookingId, true, adminId)).toBe(false);
    expect(await setTestimonialPublication(activity.id, bookingId, true, adminId)).toBe(true);
    expect(await publicQuotes()).toEqual([{
      stars: 4, quote: "A practical workshop.", participantName: "Alex Participant", className: activity.title,
    }]);
    expect(await adminQuotes()).toMatchObject([{ bookingId, publishedAt: expect.any(Date) }]);
    expect(await setTestimonialPublication(activity.id, bookingId, false, adminId)).toBe(true);
    expect(await publicQuotes()).toEqual([]);
    expect(await getParticipantFeedback(activity.id, participantId)).toMatchObject({ submitted: true });
  });
});
