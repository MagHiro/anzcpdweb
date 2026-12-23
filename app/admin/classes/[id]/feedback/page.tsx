import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { AdminClassNav } from "@/components/admin-class-nav";
import { AdminFeedbackSend } from "@/components/admin-feedback-send";
import { AdminPageHeading } from "@/components/admin-page-heading";
import { AdminTestimonialControl } from "@/components/admin-testimonial-control";
import { bookings, classFeedbackResponses, classes } from "@/db/schema";
import { feedbackComments, feedbackRatings, getTestimonialContent } from "@/lib/class-feedback";
import { getDb } from "@/lib/db";
import { formatDateTime } from "@/lib/utils";
import { uuidSchema } from "@/lib/validation";
import { getAdminSessionOrNull } from "@/server/auth/session";
import { canInviteClassFeedback } from "@/server/feedback/service";

export default async function AdminClassFeedbackPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  if (!await getAdminSessionOrNull()) redirect(`/sign-in?next=/admin/classes/${id}/feedback`);
  const db = getDb();
  const [activity] = await db.select().from(classes).where(eq(classes.id, id));
  if (!activity) notFound();
  const responses = await db.select({ response: classFeedbackResponses, name: bookings.fullName })
    .from(classFeedbackResponses).innerJoin(bookings, eq(bookings.id, classFeedbackResponses.bookingId))
    .where(eq(classFeedbackResponses.classId, id)).orderBy(desc(classFeedbackResponses.submittedAt));
  return <div>
    <AdminPageHeading title={activity.title} back={{ href: "/admin/classes", label: "All classes" }} />
    <AdminClassNav classId={id} current="feedback" />
    <section className="mt-6 rounded-xl border border-[var(--line)] bg-white p-5 sm:p-6" aria-labelledby="feedback-invitations">
      <h2 id="feedback-invitations" className="display text-2xl text-[var(--forest)]">Feedback invitations</h2>
      <p className="mt-2 text-sm text-[var(--muted)]">Automatic feedback email is {activity.automaticFeedbackEmail ? "on" : "off"}. <Link href={`/admin/classes/${id}#editor-1`} className="ink-link">Change in class settings</Link></p>
      {canInviteClassFeedback(activity) ? <>
        <p className="mt-3 text-sm text-[var(--muted)]">Send an invitation for this class, including classes held before automatic feedback began. Invitations go to confirmed and partially refunded participants who weren’t marked absent.</p>
        <AdminFeedbackSend classId={id} />
      </> : <p className="mt-3 text-sm text-[var(--muted)]">Manual invitations are available for eligible classes after they end.</p>}
    </section>
    <section className="mt-8 space-y-4" aria-labelledby="feedback-responses">
      <h2 id="feedback-responses" className="display text-2xl text-[var(--forest)]">Responses ({responses.length})</h2>
      <p className="text-sm text-[var(--muted)]">Open a response to publish it as a homepage testimonial. Only responses with an answer to “Any other comments?” can be published.</p>
      {!responses.length && <p className="text-sm text-[var(--muted)]">No feedback has been submitted for this class yet.</p>}
      {responses.map(({ response, name }) => <details key={response.email} className="rounded-xl border border-[var(--line)] bg-white p-5">
        <summary className="focus-ring cursor-pointer [overflow-wrap:anywhere]">
          <strong>{name}</strong> · {response.email} <span className="text-sm text-[var(--muted)]">· {formatDateTime(response.submittedAt, activity.timezone)} ({activity.timezone})</span>
          {response.testimonialPublishedAt && <span className="ml-2 rounded-full bg-[#e4f2ea] px-2 py-1 text-xs font-semibold text-[var(--forest)]">Published testimonial</span>}
        </summary>
        <Link className="ink-link mt-3 inline-block text-sm" href={`/admin/bookings/${response.bookingId}`}>View booking</Link>
        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
          {[...feedbackRatings, ...feedbackComments].map(question => <div key={question.name}>
            <dt className="font-semibold">{question.label}</dt>
            <dd className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{response.answers[question.name] || "Not answered"}</dd>
          </div>)}
        </dl>
        {(response.testimonialPublishedAt || getTestimonialContent(response.answers)) && <div className="mt-5 border-t border-[var(--line)] pt-4">
          <AdminTestimonialControl classId={id} bookingId={response.bookingId} published={Boolean(response.testimonialPublishedAt)} />
        </div>}
      </details>)}
    </section>
  </div>;
}
