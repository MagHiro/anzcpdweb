import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClassFeedbackForm } from "@/components/class-feedback-form";
import { LinkButton } from "@/components/ui";
import { classFeedbackPath } from "@/lib/class-feedback";
import { uuidSchema } from "@/lib/validation";
import { getServerSession } from "@/server/auth/session";
import { getParticipantFeedback } from "@/server/feedback/service";

export const metadata: Metadata = { title: "Class feedback", robots: { index: false, follow: false } };

export default async function ClassFeedbackPage({ params }: { params: Promise<{ classId: string }> }) {
  const { classId } = await params;
  if (!uuidSchema.safeParse(classId).success) notFound();
  const session = await getServerSession();
  const participant = session ? await getParticipantFeedback(classId, session.user.id) : null;
  const next = encodeURIComponent(classFeedbackPath(classId));
  return <section className="mx-auto my-10 w-full max-w-2xl px-5 sm:my-16">
    <div className="rounded-2xl border border-[var(--line)] bg-white p-6 sm:p-9">
      <h1 className="display text-3xl text-[var(--forest)]">Class feedback</h1>
      {participant ? <>
        <p className="mb-5 mt-3 text-lg font-semibold">{participant.classTitle}</p>
        {participant.submitted ? <p>Thank you for sharing your feedback. We’ve received your response.</p> : <>
          <p className="mb-6 text-sm text-[var(--muted)]">Tell us about your experience. Your response will be shared with the ANZ Migration Academy team.</p>
          <ClassFeedbackForm classId={classId} />
        </>}
      </> : <>
        <p className="my-5 text-sm text-[var(--muted)]">Feedback is available to eligible participants after the class ends. Sign in with a verified account using the email address on your booking.</p>
        <div className="flex flex-wrap gap-3"><LinkButton href={`/sign-in?next=${next}`}>{session ? "Sign in with your booking email" : "Sign in"}</LinkButton>
          <LinkButton href={`/register?next=${next}`} variant="secondary">Create an account</LinkButton></div>
      </>}
    </div>
  </section>;
}
