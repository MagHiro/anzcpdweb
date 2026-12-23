"use client";

import { useActionState } from "react";
import { ConfirmForm } from "@/components/confirm-form";
import { Button, FormNotice } from "@/components/ui";
import { setTestimonialPublicationAction } from "@/server/actions/feedback";

export function AdminTestimonialControl({ classId, bookingId, published }: { classId: string; bookingId: string; published: boolean }) {
  const [state, action, pending] = useActionState(async () => {
    try {
      return await setTestimonialPublicationAction(classId, bookingId, !published);
    } catch {
      return { ok: false, message: "The testimonial could not be updated. Please try again." };
    }
  }, { ok: false, message: "" });

  return <ConfirmForm action={action} className="space-y-3" message={published
    ? "Remove this testimonial from the public homepage? The original feedback will remain in the admin panel."
    : "Confirm that the participant has agreed to publish their name and ‘Any other comments?’ response alongside their rating and class name on the public homepage."}>
    <Button type="submit" variant="secondary" disabled={pending}>
      {pending ? "Saving…" : published ? "Remove testimonial" : "Publish as testimonial"}
    </Button>
    <FormNotice tone={state.ok ? "success" : "error"}>{state.message}</FormNotice>
  </ConfirmForm>;
}
