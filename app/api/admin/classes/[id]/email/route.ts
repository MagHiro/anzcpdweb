import { eq } from "drizzle-orm";
import { z } from "zod";
import { auditLogs, classes, classEmailCampaigns, classEmailDrafts, emailOutbox } from "@/db/schema";
import { getDb } from "@/lib/db";
import { getServerEnv, isEmailProviderConfigured } from "@/lib/env";
import { isSameOrigin } from "@/lib/security/origin";
import { unknownClassEmailToken } from "@/lib/class-email-tokens";
import { fluidClassEmail } from "@/lib/class-email-width";
import { requestAdmin } from "@/server/auth/admin-request";
import { classEmailAttachments, classEmailBuilderRequest, classEmailParticipantValues, classEmailRecipients, classEmailValues } from "@/server/email/class-email-builder";
import { renderClassBuilderEmail } from "@/server/email/render";
import { deliverRenderedEmail } from "@/server/email/service";
import { consumeRateLimit } from "@/server/security/rate-limit";

const error = (message: string, status: number) => Response.json({ error: message }, { status });
const maxRequestBytes = 2 * 1024 * 1024;

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOrigin(request)) return error("Request origin not allowed.", 403);
  const admin = await requestAdmin(request.headers);
  if (!admin) return error("Administrator access required.", 403);
  const { id: classId } = await params;
  if (!z.uuid().safeParse(classId).success) return error("Class not found.", 404);
  if (Number(request.headers.get("content-length")) > maxRequestBytes) return error("The email design is too large.", 413);
  const body = await request.text().catch(() => "");
  if (Buffer.byteLength(body) > maxRequestBytes) return error("The email design is too large.", 413);
  let json: unknown;
  try { json = JSON.parse(body); } catch { return error("Invalid email request.", 400); }
  const parsed = classEmailBuilderRequest.safeParse(json);
  if (!parsed.success) return error("Check the email subject, design, recipient and attachment selection.", 400);
  const data = parsed.data;
  const db = getDb();
  const [activity] = await db.select().from(classes).where(eq(classes.id, classId));
  if (!activity) return error("Class not found.", 404);

  if (data.action === "save") {
    const draft = { subject: data.subject, design: data.design, attachmentIds: data.attachmentIds, fullWidth: data.fullWidth, updatedAt: new Date() };
    await db.insert(classEmailDrafts).values({ classId, ...draft }).onConflictDoUpdate({ target: classEmailDrafts.classId, set: draft });
    return Response.json({ success: true });
  }

  const unknown = unknownClassEmailToken(data.subject) ?? unknownClassEmailToken(data.html);
  if (unknown) return error(`Unrecognised token: ${unknown}.`, 400);
  if (!isEmailProviderConfigured(getServerEnv())) return error("Email delivery is not configured.", 503);
  if (!await consumeRateLimit({ key: `class-email-builder:${admin.id}`, limit: 10, windowMs: 60_000 })) return error("Too many requests. Try again in a minute.", 429);
  const values = classEmailValues(activity);
  const html = data.widthPercentage || data.fullWidth ? fluidClassEmail(data.html, data.widthPercentage) : data.html;

  if (data.action === "test") {
    try {
      const attachments = await classEmailAttachments(classId, data.attachmentIds);
      const sample = classEmailParticipantValues({ id: "00000000-0000-4000-8000-000000000000", email: data.email, fullName: "Sample Participant" });
      const rendered = renderClassBuilderEmail({ html, subject: `[Test] ${data.subject}` }, { ...values, ...sample });
      await deliverRenderedEmail(data.email, rendered, attachments);
      return Response.json({ success: true });
    } catch (cause) {
      console.error("Class test email failed", cause);
      return error("The test email could not be sent. Check the selected PDFs and email provider.", 422);
    }
  }

  try {
    return await db.transaction(async tx => {
      await tx.select({ id: classes.id }).from(classes).where(eq(classes.id, classId)).for("update");
      const [previous] = await tx.select().from(auditLogs).where(eq(auditLogs.id, data.campaignId));
      if (previous) {
        if (previous.action !== "CLASS_BUILDER_EMAIL_QUEUED" || previous.actorUserId !== admin.id || previous.entityId !== classId) return error("This send request has already been used.", 409);
        return Response.json({ count: (previous.metadata as { count: number }).count });
      }
      const recipients = await classEmailRecipients(classId, tx);
      if (recipients.length !== data.recipientCount) return error("The participant count changed. Reload the page before sending.", 409);
      try { await classEmailAttachments(classId, data.attachmentIds); }
      catch (cause) { return error(cause instanceof Error ? cause.message : "Check the selected PDFs.", 422); }

      await tx.insert(classEmailCampaigns).values({ id: data.campaignId, classId, subject: data.subject, html, attachmentIds: data.attachmentIds, classValues: values });
      for (let offset = 0; offset < recipients.length; offset += 100) {
        await tx.insert(emailOutbox).values(recipients.slice(offset, offset + 100).map(recipient => ({
          dedupeKey: `class-builder:${data.campaignId}:${recipient.email}`,
          messageType: "CLASS_BUILDER_EMAIL", recipientEmail: recipient.email,
          payload: { campaignId: data.campaignId, bookingId: recipient.id },
        })));
      }
      await tx.insert(auditLogs).values({ id: data.campaignId, actorUserId: admin.id, action: "CLASS_BUILDER_EMAIL_QUEUED", entityType: "class", entityId: classId, metadata: { count: recipients.length, attachmentCount: data.attachmentIds.length } });
      return Response.json({ count: recipients.length });
    });
  } catch (cause) {
    console.error("Class email campaign could not be queued", cause);
    return error("Could not queue the email. You can retry this send safely.", 500);
  }
}
