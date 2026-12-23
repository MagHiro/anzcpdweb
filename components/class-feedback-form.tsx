"use client";

import { useActionState } from "react";
import { Button, Field, FormNotice, Select, TextArea } from "@/components/ui";
import { feedbackCommentLimit, feedbackComments, feedbackRatings } from "@/lib/class-feedback";
import { submitClassFeedbackAction } from "@/server/actions/feedback";

export function ClassFeedbackForm({ classId }: { classId: string }) {
  const [message, action, pending] = useActionState(submitClassFeedbackAction.bind(null, classId), "");
  return <form action={action} className="space-y-5">
    <FormNotice>{message}</FormNotice>
    {feedbackRatings.map(question => <Field key={question.name} label={question.label} required={question.required}>
      <Select name={question.name} defaultValue="" required={question.required}>
        <option value="">{question.required ? "Choose an answer" : "Choose an answer (optional)"}</option>
        {question.options.map(option => <option key={option}>{option}</option>)}
      </Select>
    </Field>)}
    {feedbackComments.map(question => <Field key={question.name} label={question.label} hint="Optional">
      <TextArea name={question.name} maxLength={feedbackCommentLimit} rows={3} />
    </Field>)}
    <Button type="submit" disabled={pending}>{pending ? "Submitting…" : "Submit feedback"}</Button>
  </form>;
}
