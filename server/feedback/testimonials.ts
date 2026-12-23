import { and, desc, eq, isNotNull } from "drizzle-orm";
import { bookings, classFeedbackResponses, classes } from "@/db/schema";
import { getTestimonialContent } from "@/lib/class-feedback";
import { getDb } from "@/lib/db";
import { writeAuditLog } from "@/server/audit";

function testimonialResponses() {
  return getDb().select({
    classId: classFeedbackResponses.classId,
    bookingId: classFeedbackResponses.bookingId,
    answers: classFeedbackResponses.answers,
    publishedAt: classFeedbackResponses.testimonialPublishedAt,
    participantName: bookings.fullName,
    className: classes.title,
  }).from(classFeedbackResponses)
    .innerJoin(bookings, eq(bookings.id, classFeedbackResponses.bookingId))
    .innerJoin(classes, eq(classes.id, classFeedbackResponses.classId));
}

export async function getPublishedTestimonials() {
  const rows = await testimonialResponses()
    .where(isNotNull(classFeedbackResponses.testimonialPublishedAt))
    .orderBy(desc(classFeedbackResponses.testimonialPublishedAt), desc(classFeedbackResponses.bookingId));

  return rows.flatMap(({ answers, participantName, className }) => {
    const content = getTestimonialContent(answers);
    return content ? [{ ...content, participantName, className }] : [];
  });
}

export async function getAdminTestimonials() {
  const rows = await testimonialResponses()
    .orderBy(desc(classFeedbackResponses.submittedAt), desc(classFeedbackResponses.bookingId));

  return rows.flatMap(({ answers, ...attribution }) => {
    const content = getTestimonialContent(answers);
    return content || attribution.publishedAt ? [{ ...attribution, content }] : [];
  });
}

export async function setTestimonialPublication(classId: string, bookingId: string, publish: boolean, actorUserId: string) {
  return getDb().transaction(async tx => {
    const [response] = await tx.select().from(classFeedbackResponses).where(and(
      eq(classFeedbackResponses.classId, classId), eq(classFeedbackResponses.bookingId, bookingId),
    )).for("update");
    if (!response || (publish && !getTestimonialContent(response.answers))) return false;
    if (Boolean(response.testimonialPublishedAt) === publish) return true;

    await tx.update(classFeedbackResponses).set({ testimonialPublishedAt: publish ? new Date() : null }).where(and(
      eq(classFeedbackResponses.classId, classId), eq(classFeedbackResponses.email, response.email),
    ));
    await writeAuditLog({
      actorUserId, action: publish ? "TESTIMONIAL_PUBLISHED" : "TESTIMONIAL_UNPUBLISHED",
      entityType: "booking", entityId: bookingId, metadata: { classId },
    }, tx);
    return true;
  });
}
