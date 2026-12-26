"use client";

import { useActionState } from "react";
import { Button, Field, FormNotice, Select, TextArea } from "@/components/ui";
import { feedbackCommentLimit, feedbackComments, feedbackRatings } from "@/lib/class-feedback";
import { submitClassFeedbackAction } from "@/server/actions/feedback";

export function ClassFeedbackForm({ classId }: { classId: string }) {
  const [message, action, pending] = useActionState(submitClassFeedbackAction.bind(null, classId), "");
  return <form action={action} className="space-y-5">
    <FormNotice>{message}</FormNotice>
    <section className="grid gap-4 border-t border-[var(--line)] pt-6" aria-labelledby="feedback-ratings">
      <h2 id="feedback-ratings">Your experience</h2>
      {feedbackRatings.map(question => <Field key={question.name} label={question.label} required={question.required}>
        <Select name={question.name} defaultValue="" required={question.required}>
          <option value="">{question.required ? "Choose an answer" : "Choose an answer (optional)"}</option>
          {question.options.map(option => <option key={option}>{option}</option>)}
        </Select>
      </Field>)}
    </section>
    <section className="grid gap-4 border-t border-[var(--line)] pt-6" aria-labelledby="feedback-comments">
      <h2 id="feedback-comments">Comments <span className="eyebrow text-[var(--muted)]">Optional</span></h2>
      {feedbackComments.map(question => <Field key={question.name} label={question.label}>
        <TextArea name={question.name} maxLength={feedbackCommentLimit} rows={3} />
      </Field>)}
    </section>
    <Button type="submit" disabled={pending}>{pending ? "Submitting…" : "Submit feedback"}</Button>
  </form>;
}
