"use client";

import { useRef, useState } from "react";
import { Badge, Button, FormNotice } from "@/components/ui";
import { resourceTemplateLabels, resourceTemplateReady, type ResourceTemplate } from "@/server/email/class-email";

export function AdminResourceEmail({ classId, recipientCount, ready, hasPublishedPdf }: {
  classId: string; recipientCount: number; ready: { materials: boolean; recording: boolean }; hasPublishedPdf: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [success, setSuccess] = useState<string>();
  const pending = useRef<{ campaignId: string; template: ResourceTemplate } | null>(null);
  async function send(template: ResourceTemplate) {
    if (busy || !resourceTemplateReady(template, ready) || !recipientCount) return;
    if (!window.confirm(`Send ${resourceTemplateLabels[template].toLowerCase()} to ${recipientCount} ${recipientCount === 1 ? "recipient" : "recipients"}?`)) return;
    if (pending.current?.template !== template) pending.current = { campaignId: crypto.randomUUID(), template };
    setBusy(true); setError(undefined); setSuccess(undefined);
    try {
      const response = await fetch("/api/admin/resource-email", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ classId, ...pending.current }) });
      const result = await response.json().catch(() => null);
      if (!response.ok || typeof result?.count !== "number") throw new Error(result?.error ?? "Couldn’t queue the email. Try again.");
      setSuccess(result.count === 1 ? "1 email queued." : `${result.count} emails queued.`);
      pending.current = null;
    } catch (error) { setError(error instanceof Error ? error.message : "Couldn’t queue the email. Try again."); }
    finally { setBusy(false); }
  }
  const descriptions: Record<ResourceTemplate, string> = {
    MATERIALS: ready.materials ? "Includes the published PDFs as attachments." : hasPublishedPdf ? "Check the published PDFs. Attachments must total 18 MB or less." : "Publish a PDF first.",
    RECORDING: ready.recording ? "Links participants to the recording in their account." : "Publish a recording first.",
    BOTH: ready.materials && ready.recording ? "Sends the PDFs and recording link in one email." : "Available when both are ready.",
  };
  return <section className="admin-resource-card-body bg-white" aria-labelledby="resource-email-heading">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 id="resource-email-heading" className="display text-2xl text-[var(--forest)]">Email participants</h2>
      <Badge tone={recipientCount ? "green" : "neutral"}>{recipientCount} {recipientCount === 1 ? "recipient" : "recipients"}</Badge>
    </div>
    {recipientCount === 0 && <p className="mt-2 text-sm text-[var(--muted)]">There are no eligible bookings to email yet.</p>}
    <ul className="mt-4 divide-y divide-[var(--line)] border-t border-[var(--line)]">
      {(Object.keys(resourceTemplateLabels) as ResourceTemplate[]).map(template => <li key={template} className="flex flex-wrap items-center justify-between gap-3 py-4 last:pb-0">
        <div className="min-w-0 flex-1 basis-40">
          <p className="text-sm font-semibold text-[var(--forest)]">{resourceTemplateLabels[template]}</p>
          <p className="mt-1 text-xs leading-5 text-[var(--muted)]">{descriptions[template]}</p>
        </div>
        <Button type="button" variant="secondary" size="sm" aria-label={`Send ${resourceTemplateLabels[template].toLowerCase()}`} disabled={busy || !recipientCount || !resourceTemplateReady(template, ready)} onClick={() => void send(template)}>Send</Button>
      </li>)}
    </ul>
    <FormNotice>{error}</FormNotice><FormNotice tone="success">{success}</FormNotice>
  </section>;
}
