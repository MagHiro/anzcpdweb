"use client";

import { useActionState } from "react";
import { ConfirmForm } from "@/components/confirm-form";
import { Button, FormNotice } from "@/components/ui";
import { sendClassFeedbackAction } from "@/server/actions/admin";

export function AdminFeedbackSend({ classId }: { classId: string }) {
  const [state, action, pending] = useActionState(async () => {
    try {
      return await sendClassFeedbackAction(classId);
    } catch {
      return { ok: false, message: "The invitations could not be queued. Please try again." };
    }
  }, { ok: false, message: "" });
  return <ConfirmForm action={action} message="Queue one feedback invitation per booking email for eligible participants who have not already been invited or responded?" className="mt-4 space-y-3">
    <Button type="submit" disabled={pending}>{pending ? "Queuing…" : "Send feedback email"}</Button>
    <FormNotice tone={state.ok ? "success" : "error"}>{state.message}</FormNotice>
  </ConfirmForm>;
}
