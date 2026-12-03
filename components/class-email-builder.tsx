"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { EditorRef } from "react-email-editor";
import { Button, Field, FormNotice, TextInput } from "@/components/ui";
import { classEmailTokens } from "@/lib/class-email-tokens";
import { fullWidthClassEmail } from "@/lib/class-email-width";
import { MAX_PDF_BATCH_FILES } from "@/lib/class-resource-limits";

const EmailEditor = dynamic(() => import("react-email-editor"), { ssr: false });
type Editor = NonNullable<EditorRef["editor"]>;
type Design = Parameters<Editor["loadDesign"]>[0];

const mergeTags = Object.fromEntries(Object.entries(classEmailTokens).map(([key, name]) => [key, { name, value: `{${key}}` }]));

function exportEmail(editor: Editor) {
  return new Promise<{ design: Design; html: string }>((resolve, reject) => {
    const timeout = window.setTimeout(() => reject(new Error("The editor did not respond. Try again.")), 12_000);
    editor.exportHtml(result => {
      window.clearTimeout(timeout);
      resolve(result);
    });
  });
}

export function ClassEmailBuilder({ classId, draft, materials, recipientCount, adminEmail }: {
  classId: string;
  draft?: { subject: string; design: unknown; attachmentIds: string[]; fullWidth: boolean };
  materials: { id: string; title: string }[];
  recipientCount: number;
  adminEmail: string;
}) {
  const editor = useRef<Editor>(null);
  const pending = useRef<{ id: string; content: string }>(null);
  const [ready, setReady] = useState(false);
  const [loadDelayed, setLoadDelayed] = useState(false);
  const [subject, setSubject] = useState(draft?.subject ?? "{class:title}");
  const [fullWidth, setFullWidth] = useState(draft?.fullWidth ?? false);
  const [preview, setPreview] = useState<string>();
  const [attachments, setAttachments] = useState(draft?.attachmentIds.filter(id => materials.some(material => material.id === id)) ?? []);
  const [testEmail, setTestEmail] = useState(adminEmail);
  const [busy, setBusy] = useState<"save" | "test" | "send" | "preview">();
  const [error, setError] = useState<string>();
  const [success, setSuccess] = useState<string>();

  useEffect(() => {
    if (ready) return;
    const timeout = window.setTimeout(() => setLoadDelayed(true), 20_000);
    return () => window.clearTimeout(timeout);
  }, [ready]);

  function onReady(instance: Editor) {
    editor.current = instance;
    if (draft) {
      instance.addEventListener("design:loaded", () => setReady(true));
      instance.loadDesign(draft.design as Design);
    } else setReady(true);
  }

  async function submit(action: "save" | "test" | "send" | "preview") {
    if (busy || !ready || !editor.current) return;
    if (action === "send" && !window.confirm(`Queue this email for ${recipientCount} class ${recipientCount === 1 ? "participant" : "participants"}?`)) return;
    setBusy(action);
    setError(undefined);
    setSuccess(undefined);
    try {
      const { html, design } = await exportEmail(editor.current);
      if (action === "preview") {
        setPreview(fullWidthClassEmail(html));
        return;
      }
      const fields = { subject, attachmentIds: attachments, fullWidth };
      let payload;
      if (action === "save") payload = { action, ...fields, design };
      else if (action === "test") payload = { action, ...fields, html, email: testEmail.trim() };
      else {
        const content = JSON.stringify({ ...fields, design });
        if (pending.current?.content !== content) pending.current = { id: crypto.randomUUID(), content };
        payload = { action, ...fields, html, campaignId: pending.current.id, recipientCount };
      }
      const response = await fetch(`/api/admin/classes/${classId}/email`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error ?? "The request failed. Try again.");
      if (action === "send") pending.current = null;
      setSuccess(action === "save" ? "Draft saved." : action === "test" ? `Test email sent to ${testEmail.trim()}.` : `${result.count} ${result.count === 1 ? "email" : "emails"} queued.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The request failed. Try again.");
    } finally { setBusy(undefined); }
  }

  return <div className="grid min-w-0 gap-5">
    <section className="admin-detail-panel grid gap-4 bg-white p-5" aria-label="Email builder">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="display text-2xl">Email builder</h2>
        <Button type="button" variant="secondary" disabled={!ready || !!busy} onClick={() => void submit("save")}>{busy === "save" ? "Saving…" : "Save draft"}</Button>
      </div>
      <Field label="Email subject"><TextInput value={subject} maxLength={240} onChange={event => setSubject(event.target.value)} /></Field>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--line)] p-3">
        <div>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={fullWidth} disabled={!!busy} onChange={event => { setFullWidth(event.target.checked); setPreview(undefined); }} />
            Full width
          </label>
          <p className="mt-1 text-sm text-[var(--muted)]">Use the full message pane in test and participant emails. The editing canvas keeps its original width.</p>
        </div>
        {fullWidth && (preview
          ? <Button type="button" variant="secondary" size="sm" onClick={() => setPreview(undefined)}>Back to editor</Button>
          : <Button type="button" variant="secondary" size="sm" disabled={!ready || !!busy} onClick={() => void submit("preview")}>{busy === "preview" ? "Opening preview…" : "Preview full width"}</Button>)}
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer font-semibold">Personalisation tokens</summary>
        <p className="mt-2">Insert a merge tag in the editor or paste a token into the subject or body.</p>
        <ul className="mt-2 grid gap-1 sm:grid-cols-2">{Object.entries(classEmailTokens).map(([key, label]) => <li key={key}><code>{`{${key}}`}</code> — {label}</li>)}</ul>
      </details>
      {!ready && <p role="status" className="text-sm">{loadDelayed ? "The email editor is taking longer than expected. Reload if it doesn’t open." : "Loading the editor…"}</p>}
      <div hidden={!!preview} className="admin-email-editor rounded-lg border border-[var(--line)]">
        <EmailEditor editorId="class-email-editor" minHeight={650} options={{ mergeTags }} onReady={onReady} />
      </div>
      {preview && <iframe title="Full-width email preview" sandbox="" referrerPolicy="no-referrer" className="h-[650px] w-full rounded-lg border border-[var(--line)]" srcDoc={preview} />}
    </section>

    <section className="admin-detail-panel grid gap-4 bg-white p-5" aria-label="Attachments and sending">
      <fieldset disabled={!!busy}>
        <legend className="display text-2xl">Attachments</legend>
        <p className="my-2 text-sm">Choose up to {MAX_PDF_BATCH_FILES} published PDFs, 18 MB combined. <a className="ink-link" href={`/admin/classes/${classId}/resources`}>Manage class PDFs</a></p>
        {!materials.length && <p className="text-sm text-[var(--muted)]">This class has no published PDFs.</p>}
        <div className="grid gap-2 sm:grid-cols-2">{materials.map(material => <label key={material.id} className="flex items-start gap-2 text-sm break-words">
          <input type="checkbox" className="mt-1" checked={attachments.includes(material.id)} disabled={attachments.length >= MAX_PDF_BATCH_FILES && !attachments.includes(material.id)}
            onChange={event => setAttachments(event.target.checked ? [...attachments, material.id] : attachments.filter(id => id !== material.id))} />
          <span className="min-w-0">{material.title}</span>
        </label>)}</div>
      </fieldset>
      <form className="flex flex-wrap items-end gap-3 border-t border-[var(--line)] pt-4" onSubmit={event => { event.preventDefault(); void submit("test"); }}>
        <Field label="Test email recipient" className="min-w-0 flex-1 basis-60"><TextInput type="email" required maxLength={254} value={testEmail} onChange={event => setTestEmail(event.target.value)} /></Field>
        <Button type="submit" variant="secondary" disabled={!ready || !!busy || !subject.trim()}>{busy === "test" ? "Sending test…" : "Send test email"}</Button>
        <p className="basis-full text-sm text-[var(--muted)]">The test goes only to this address and uses sample participant details.</p>
      </form>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-4">
        <p className="text-sm">{recipientCount} eligible {recipientCount === 1 ? "participant" : "participants"}</p>
        <Button type="button" disabled={!ready || !!busy || !subject.trim() || !recipientCount} onClick={() => void submit("send")}>{busy === "send" ? "Queuing…" : "Send to participants"}</Button>
      </div>
      <FormNotice>{error}</FormNotice><FormNotice tone="success">{success}</FormNotice>
    </section>
  </div>;
}
