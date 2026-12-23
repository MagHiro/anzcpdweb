"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { classFeedbackPath, classFeedbackSchema } from "@/lib/class-feedback";
import { uuidSchema } from "@/lib/validation";
import { getServerSession, requireAdminSession } from "@/server/auth/session";
import { submitClassFeedback } from "@/server/feedback/service";
import { setTestimonialPublication } from "@/server/feedback/testimonials";

export async function submitClassFeedbackAction(classId: string, _previous: string, formData: FormData) {
  if (!uuidSchema.safeParse(classId).success) return "This feedback form is unavailable.";
  const session = await getServerSession();
  if (!session) redirect(`/sign-in?next=${encodeURIComponent(classFeedbackPath(classId))}`);
  const answers = classFeedbackSchema.safeParse(Object.fromEntries(formData));
  if (!answers.success) return "Answer the required questions and check the length of your comments.";
  if (!await submitClassFeedback(classId, session.user.id, answers.data)) return "Sign in with the verified email address you used to book this class.";
  redirect(classFeedbackPath(classId));
}

export async function setTestimonialPublicationAction(classId: string, bookingId: string, publish: boolean) {
  const session = await requireAdminSession();
  if (!uuidSchema.safeParse(classId).success || !uuidSchema.safeParse(bookingId).success || typeof publish !== "boolean") {
    return { ok: false, message: "Invalid testimonial selection." };
  }
  if (!await setTestimonialPublication(classId, bookingId, publish, session.user.id)) {
    return { ok: false, message: "This response is unavailable or does not have a comment to publish." };
  }
  revalidatePath("/admin/testimonials");
  revalidatePath(`/admin/classes/${classId}/feedback`);
  revalidatePath("/");
  return { ok: true, message: publish ? "Testimonial published on the homepage." : "Testimonial removed from the homepage." };
}
