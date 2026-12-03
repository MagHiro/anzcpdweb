import { and, asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { AdminClassNav } from "@/components/admin-class-nav";
import { ClassEmailBuilder } from "@/components/class-email-builder";
import { AdminPageHeading } from "@/components/admin-page-heading";
import { classEmailDrafts, classResources } from "@/db/schema";
import { getDb } from "@/lib/db";
import { formatDateTime } from "@/lib/utils";
import { uuidSchema } from "@/lib/validation";
import { getAdminClassById } from "@/server/catalogue/queries";
import { getAdminSessionOrNull } from "@/server/auth/session";
import { classEmailRecipients } from "@/server/email/class-email-builder";

export default async function ClassEmailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const session = await getAdminSessionOrNull();
  if (!session) notFound();
  const row = await getAdminClassById(id);
  if (!row) notFound();
  const db = getDb();
  const [[draft], materials, recipients] = await Promise.all([
    db.select().from(classEmailDrafts).where(eq(classEmailDrafts.classId, id)),
    db.select({ id: classResources.id, title: classResources.title }).from(classResources).where(and(
      eq(classResources.classId, id), eq(classResources.kind, "MATERIAL"), eq(classResources.published, true),
    )).orderBy(asc(classResources.title)),
    classEmailRecipients(id),
  ]);
  return <>
    <AdminPageHeading title={row.class.title} back={{ href: "/admin/classes", label: "All classes" }} description={`${formatDateTime(row.class.startAt, row.class.timezone)} · ${row.class.timezone}`} />
    <AdminClassNav classId={id} current="email" />
    <ClassEmailBuilder key={id} classId={id} draft={draft} materials={materials} recipientCount={recipients.length} adminEmail={session.user.email} />
  </>;
}
