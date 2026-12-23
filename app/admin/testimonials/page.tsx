import Link from "next/link";
import { AdminPageHeading } from "@/components/admin-page-heading";
import { AdminTestimonialControl } from "@/components/admin-testimonial-control";
import { requireAdminSession } from "@/server/auth/session";
import { getAdminTestimonials } from "@/server/feedback/testimonials";

export default async function AdminTestimonialsPage() {
  await requireAdminSession();
  const testimonials = await getAdminTestimonials();
  const publishedCount = testimonials.filter(testimonial => testimonial.publishedAt).length;

  return <div>
    <AdminPageHeading title="Testimonials" description="Choose which feedback responses appear on the homepage. This list includes responses from all classes with an answer to “Any other comments?”." />
    <p className="mt-6 text-sm text-[var(--muted)]">{publishedCount} published · {testimonials.length - publishedCount} available to publish</p>
    {testimonials.length === 0 ? <p className="mt-4 rounded-xl border border-[var(--line)] bg-white p-5 text-sm text-[var(--muted)]">No feedback responses with comments are available yet.</p> :
      <ul className="mt-4 grid gap-4">
        {testimonials.map(({ classId, bookingId, publishedAt, participantName, className, content }) => <li key={`${classId}:${bookingId}`} className="rounded-xl border border-[var(--line)] bg-white p-5 [overflow-wrap:anywhere]">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-semibold text-[var(--forest)]">{participantName}</p>
              <Link href={`/admin/classes/${classId}/feedback`} className="ink-link text-sm">{className}</Link>
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${publishedAt ? "bg-[var(--color-success-soft)] text-[var(--color-success)]" : "bg-[var(--mist)] text-[var(--muted)]"}`}>
              {publishedAt ? "Published" : "Unpublished"}
            </span>
          </div>
          {content ? <>
            <p className="mt-4 text-sm font-semibold text-[var(--fern)]">{content.stars} out of 5 stars</p>
            <blockquote className="mt-1 whitespace-pre-wrap text-sm leading-6">{content.quote}</blockquote>
          </> : <p className="mt-4 text-sm text-[var(--muted)]">This response no longer has a comment or rating that can be shown on the homepage.</p>}
          <div className="mt-4">
            <AdminTestimonialControl classId={classId} bookingId={bookingId} published={Boolean(publishedAt)} />
          </div>
        </li>)}
      </ul>}
  </div>;
}
