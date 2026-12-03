"use client";

import { useState, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import { Badge, Button, Field, FormNotice, Select, TextInput } from "@/components/ui";
import { RecordingPlayer } from "@/components/recording-player";
import { resourceResponse } from "@/lib/http-response";
import { MAX_PDF_BATCH_BYTES, MAX_PDF_BATCH_FILES, MAX_PDF_BYTES } from "@/lib/class-resource-limits";

type Resource = { id: string; title: string; kind: string; published: boolean; objectKey?: string | null };
export function ClassResourceManager({ classId, resources }: { classId: string; resources: Resource[] }) {
  const router = useRouter();
  const [kind, setKind] = useState("MATERIAL");
  const [pdfs, setPdfs] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [success, setSuccess] = useState<string>();
  const [progress, setProgress] = useState<number>();
  async function uploadRecording(data: FormData) {
    const file = data.get("file");
    if (!(file instanceof File) || !file.size || file.size > 2 * 1024 * 1024 * 1024) { setError("Choose an MP4 video up to 2 GB."); return false; }
    setBusy(true); setError(undefined); setSuccess(undefined); setProgress(0);
    try {
      const created = await fetch("/api/admin/recordings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ classId, title: data.get("title") }) });
      const resource = await resourceResponse(created);
      if (!created.ok) throw new Error(resource.error ?? "Recording could not be created.");
      const chunkSize = 4 * 1024 * 1024;
      for (let offset = 0; offset < file.size; offset += chunkSize) {
        const response = await fetch(`/api/admin/recordings?id=${resource.id}`, { method: "PUT", headers: { "content-type": "application/octet-stream", "x-upload-offset": String(offset), "x-upload-total": String(file.size) }, body: file.slice(offset, offset + chunkSize) });
        const result = await resourceResponse(response);
        if (!response.ok) throw new Error(result.error ?? "Upload failed. Remove the incomplete draft and try again.");
        setProgress(Math.round(Math.min(offset + chunkSize, file.size) / file.size * 100));
      }
      setSuccess("Recording uploaded. Publish it when ready.");
      return true;
    } catch (error) { setError(error instanceof Error ? error.message : "Recording upload failed."); return false; }
    finally { setBusy(false); setProgress(undefined); router.refresh(); }
  }
  async function send(form: FormData, notice: string) {
    setBusy(true); setError(undefined); setSuccess(undefined);
    form.set("classId", classId);
    try {
      const response = await fetch("/api/admin/class-resources", { method: "POST", body: form });
      const result = await resourceResponse(response);
      if (!response.ok) throw new Error(result.error ?? "Resource update failed.");
      setSuccess(notice); router.refresh();
      return true;
    } catch (error) { setError(error instanceof Error ? error.message : "Resource update failed."); return false; }
    finally { setBusy(false); }
  }
  async function action(resourceId: string, action: string) {
    if (action === "remove" && !window.confirm("Remove this item? Participants will lose access if it’s published.")) return;
    const data = new FormData(); data.set("resourceId", resourceId); data.set("action", action);
    await send(data, action === "publish" ? "Published." : action === "hide" ? "Moved back to drafts." : "Removed.");
  }
  async function add(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    data.set("action", "add");
    if (kind === "MATERIAL") {
      const invalid = pdfs.find(file => !file.size || file.size > MAX_PDF_BYTES);
      if (invalid || pdfs.length > MAX_PDF_BATCH_FILES || pdfs.reduce((sum, file) => sum + file.size, 0) > MAX_PDF_BATCH_BYTES) {
        setSuccess(undefined);
        setError(invalid ? `${invalid.name} must be a non-empty PDF up to 5 MB.` : "Select up to 20 PDFs and 18 MB at a time.");
        return;
      }
    }
    const notice = pdfs.length > 1 ? `${pdfs.length} drafts added.` : "Draft added.";
    if (await (kind === "UPLOAD" ? uploadRecording(data) : send(data, notice))) {
      form.reset();
      setPdfs([]);
    }
  }

  return <section className="bg-white" aria-labelledby="resources-heading">
    <div className="admin-resource-card-body">
      <h2 id="resources-heading" className="display text-2xl text-[var(--forest)]">Add materials &amp; recordings</h2>
      <form className="mt-5" onSubmit={add}>
        <fieldset disabled={busy} className="grid min-w-0 gap-4">
          <Field label="What are you adding?" className="sm:max-w-xs">
            <Select name="kind" value={kind} onChange={event => { setKind(event.target.value); setPdfs([]); setError(undefined); }}>
              <option value="MATERIAL">PDFs</option>
              <option value="UPLOAD">Video file</option>
              <option value="RECORDING">Recording link</option>
            </Select>
          </Field>
          {kind === "MATERIAL" ? <div className="admin-pdf-picker">
            <Field label="PDF files" hint="Up to 20 PDFs per upload, 5 MB each and 18 MB total." required>
              <input name="file" type="file" accept="application/pdf,.pdf" multiple required onChange={event => setPdfs(Array.from(event.target.files ?? []))} className="focus-ring w-full min-w-0 text-sm" />
            </Field>
            {pdfs.length > 1 && <ul aria-label="Selected PDFs" className="mt-3 list-disc space-y-1 pl-5 text-sm text-[var(--muted)]">
              {pdfs.map((file, index) => <li key={index}>{file.name}</li>)}
            </ul>}
            {pdfs.length === 1 && <Field className="mt-3" label="Title (optional)" hint="Leave blank to use the filename."><TextInput name="title" maxLength={180} /></Field>}
          </div> : <>
            <Field label="Recording title" required><TextInput name="title" maxLength={180} required /></Field>
            {kind === "UPLOAD" ? <Field label="Video file" hint="MP4 (H.264/AAC), up to 2 GB." required>
              <input key="video" name="file" type="file" accept="video/mp4,.mp4" required className="focus-ring w-full min-w-0 text-sm" />
            </Field> : <Field label="Recording URL" hint="Set access permissions with your video host." required>
              <TextInput name="recordingUrl" type="url" placeholder="https://" maxLength={2000} required />
            </Field>}
          </>}
          {progress !== undefined && <div role="status" className="text-sm text-[var(--muted)]">Uploading recording… {progress}%<progress value={progress} max={100} aria-label="Recording upload" className="mt-2 block w-full" /></div>}
          <div><Button type="submit">{busy ? "Saving…" : pdfs.length > 1 ? "Add drafts" : "Add draft"}</Button></div>
        </fieldset>
      </form>
      <FormNotice>{error}</FormNotice><FormNotice tone="success">{success}</FormNotice>
    </div>
    <div className="admin-resource-card-body border-t border-[var(--line)]">
      <div className="flex items-center gap-2">
        <h3 className="text-base font-semibold text-[var(--forest)]">Class files &amp; links</h3>
        <Badge>{resources.length}</Badge>
      </div>
      <p className="mt-1 text-sm text-[var(--muted)]">{resources.length ? "Publish items to make them available to participants." : "Nothing added yet. Upload a PDF or add a recording to get started."}</p>
      {resources.length > 0 && <ul className="mt-3 divide-y divide-[var(--line)]">{resources.map(resource => <li key={resource.id} className="flex flex-wrap items-start justify-between gap-3 py-3 last:pb-0">
        <div className={resource.kind === "RECORDING" && resource.objectKey ? "w-full min-w-0" : "min-w-0"}>
          <a href={`/api/class-resources/${resource.id}`} target="_blank" rel="noreferrer" className="ink-link font-medium">{resource.title}</a>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
            {resource.kind === "MATERIAL" ? "PDF" : resource.objectKey ? "Video" : "Recording link"}
            <Badge tone={resource.published ? "green" : "amber"}>{resource.published ? "Published" : "Draft"}</Badge>
          </div>
          {resource.kind === "RECORDING" && resource.objectKey && <RecordingPlayer id={resource.id} title={resource.title} />}
        </div>
        <div className="flex flex-wrap gap-2"><Button disabled={busy} type="button" variant="secondary" size="sm" onClick={() => action(resource.id, resource.published ? "hide" : "publish")}>{resource.published ? "Unpublish" : "Publish"}</Button><Button disabled={busy} type="button" variant="quiet" size="sm" onClick={() => action(resource.id, "remove")}>Remove</Button></div>
      </li>)}</ul>}
    </div>
  </section>;
}
