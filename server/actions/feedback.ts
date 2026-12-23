"use server";

import { redirect } from "next/navigation";
import { classFeedbackPath, classFeedbackSchema } from "@/lib/class-feedback";
import { uuidSchema } from "@/lib/validation";
import { getServerSession } from "@/server/auth/session";
import { submitClassFeedback } from "@/server/feedback/service";

export async function submitClassFeedbackAction(classId: string, _previous: string, formData: FormData) {
  if (!uuidSchema.safeParse(classId).success) return "This feedback form is unavailable.";
  const session = await getServerSession();
  if (!session) redirect(`/sign-in?next=${encodeURIComponent(classFeedbackPath(classId))}`);
  const answers = classFeedbackSchema.safeParse(Object.fromEntries(formData));
  if (!answers.success) return "Answer the required questions and check the length of your comments.";
  if (!await submitClassFeedback(classId, session.user.id, answers.data)) return "Sign in with the verified email address you used to book this class.";
  redirect(classFeedbackPath(classId));
}
