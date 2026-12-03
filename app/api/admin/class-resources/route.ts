import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { auditLogs, classResources, classes } from "@/db/schema";
import { MAX_PDF_BATCH_BYTES, MAX_PDF_BATCH_FILES, MAX_RESOURCE_REQUEST_BYTES } from "@/lib/class-resource-limits";
import { getDb } from "@/lib/db";
import { isSameOrigin } from "@/lib/security/origin";
import { requestAdmin } from "@/server/auth/admin-request";
import { deletePrivatePdf, storePrivatePdf } from "@/server/media/private-resources";
import { writeAuditLog } from "@/server/audit";
import { deletePrivateRecording, recordingSize } from "@/server/media/private-recordings";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: "Request origin not allowed." }, { status: 403 });
  const admin = await requestAdmin(request.headers);
  if (!admin) return Response.json({ error: "Administrator access required." }, { status: 403 });
  if (Number(request.headers.get("content-length")) > MAX_RESOURCE_REQUEST_BYTES) return Response.json({ error: "Upload is too large." }, { status: 413 });
  const form = await request.formData().catch(() => null);
  const parsed = z.object({ classId: z.uuid(), action: z.enum(["add", "publish", "hide", "remove"]) }).safeParse(form && Object.fromEntries(form));
  if (!parsed.success || !form) return Response.json({ error: "Invalid resource request." }, { status: 400 });
  const { classId, action } = parsed.data;
  const db = getDb();
  if (!(await db.select({ id: classes.id }).from(classes).where(eq(classes.id, classId))).length) return Response.json({ error: "Class not found." }, { status: 404 });
  const audit = { actorUserId: admin.id, action: `CLASS_RESOURCE_${action.toUpperCase()}`, entityType: "class", entityId: classId };
  if (action === "add") {
    const title = z.string().trim().max(180).safeParse(form.get("title") ?? "");
    const kind = form.get("kind");
    if (!title.success || (kind !== "MATERIAL" && kind !== "RECORDING")) return Response.json({ error: "Check the title and file type." }, { status: 400 });
    const drafts: (typeof classResources.$inferInsert)[] = [];
    try {
      if (kind === "MATERIAL") {
        const files = form.getAll("file");
        if (!files.length || !files.every(file => file instanceof File)) throw new Error("Choose at least one PDF.");
        if (files.length > MAX_PDF_BATCH_FILES || files.reduce((total, file) => total + file.size, 0) > MAX_PDF_BATCH_BYTES) {
          throw new Error("Select up to 20 PDFs and 18 MB at a time.");
        }
        for (const file of files) {
          const fileTitle = file.name.replace(/\.pdf$/i, "").trim().slice(0, 180) || "Class material";
          const objectKey = await storePrivatePdf(file).catch(() => {
            throw new Error(`Could not upload ${file.name}: check that it’s a valid PDF up to 5 MB.`);
          });
          drafts.push({ classId, title: (files.length === 1 && title.data) || fileTitle, kind, objectKey });
        }
      } else {
        if (!title.data) throw new Error("Enter a recording title.");
        const url = z.url().max(2000).safeParse(form.get("recordingUrl"));
        if (!url.success) throw new Error("Enter a valid HTTPS recording URL.");
        const target = new URL(url.data);
        if (target.protocol !== "https:" || target.username || target.password) throw new Error("Use an HTTPS link without credentials.");
        drafts.push({ classId, title: title.data, kind, recordingUrl: target.href });
      }
    } catch (error) {
      await Promise.allSettled(drafts.flatMap(draft => draft.objectKey ? [deletePrivatePdf(draft.objectKey)] : []));
      return Response.json({ error: error instanceof Error ? error.message : "Resource could not be saved." }, { status: 400 });
    }
    try {
      await db.transaction(async tx => {
        const created = await tx.insert(classResources).values(drafts).returning({ id: classResources.id });
        await tx.insert(auditLogs).values({ ...audit, metadata: created.length === 1 ? { resourceId: created[0].id } : { resourceIds: created.map(row => row.id) } });
      });
    } catch {
      await Promise.allSettled(drafts.flatMap(draft => draft.objectKey ? [deletePrivatePdf(draft.objectKey)] : []));
      return Response.json({ error: "Drafts couldn’t be saved. Try again." }, { status: 500 });
    }
  } else {
    const id = z.uuid().safeParse(form.get("resourceId"));
    if (!id.success) return Response.json({ error: "Invalid resource." }, { status: 400 });
    const resourceId = id.data;
    const condition = and(eq(classResources.id, resourceId), eq(classResources.classId, classId));
    const [resource] = await db.select().from(classResources).where(condition);
    if (!resource) return Response.json({ error: "Resource not found." }, { status: 404 });
    if (action === "remove") {
      await db.delete(classResources).where(condition);
      if (resource.objectKey) await (resource.kind === "RECORDING" ? deletePrivateRecording(resource.objectKey) : deletePrivatePdf(resource.objectKey)).catch(() => undefined);
    } else {
      if (action === "publish" && resource.kind === "RECORDING" && resource.objectKey) {
        try { await recordingSize(resource.objectKey); } catch { return Response.json({ error: "Finish uploading the recording before publishing." }, { status: 400 }); }
      }
      await db.update(classResources).set({ published: action === "publish", updatedAt: new Date() }).where(condition);
    }
    await writeAuditLog({ ...audit, metadata: { resourceId } });
  }
  return Response.json({ success: true });
}
