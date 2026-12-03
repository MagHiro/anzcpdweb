import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";
import { hashPassword } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { account, bookings, categories, classResources, classes, countries, user } from "@/db/schema";
import { getDb } from "@/lib/db";

test("class resources are draft by default and downloads require an active owned booking", async ({ page, playwright }) => {
  test.setTimeout(60000);
  test.skip(!process.env.ADMIN_TEST_EMAIL || !process.env.ADMIN_TEST_PASSWORD || !process.env.DATABASE_URL, "Local credentials required");
  const db = getDb();
  const id = randomUUID(), password = `Test-${randomUUID()}`, email = `resources-${id}@example.com`;
  await db.insert(countries).values({ code: "AU", name: "Australia", currency: "AUD", identifierType: "MARN", identifierLabel: "MARN", cpdUnitType: "POINTS", defaultTimezone: "Australia/Sydney", description: "Test" }).onConflictDoNothing();
  const [category] = await db.insert(categories).values({ country: "AU", name: "Resources test", slug: id }).returning();
  const [activity] = await db.insert(classes).values({ country: "AU", categoryId: category.id, title: "Resources test", slug: id, shortDescription: "Test", fullDescription: "Test", startAt: new Date(), endAt: new Date(Date.now() + 3600000), timezone: "Australia/Sydney", bookingOpensAt: new Date(), bookingClosesAt: new Date(), deliveryFormat: "ONLINE", priceMinorUnits: 0, currency: "AUD", unlimitedCapacity: true, status: "PUBLISHED" }).returning();
  await db.insert(user).values({ id, name: "Resource customer", email, emailVerified: true });
  await db.insert(account).values({ id: randomUUID(), userId: id, accountId: id, providerId: "credential", password: await hashPassword(password) });
  const [booking] = await db.insert(bookings).values({ classId: activity.id, userId: id, fullName: "Customer", email, country: "AU", status: "CONFIRMED", amountSnapshot: 0, currencySnapshot: "AUD", classTitleSnapshot: activity.title, timezoneSnapshot: activity.timezone, termsAcceptedAt: new Date(), refundPolicyAcceptedAt: new Date(), idempotencyKey: id }).returning();
  const customer = await playwright.request.newContext({ baseURL: "http://127.0.0.1:3100" });
  let resourceId: string | undefined;
  try {
    const { version } = await (await page.request.get("/api/version")).json();
    const headers = { origin: "http://127.0.0.1:3100", "x-app-version": version };
    expect((await page.request.post("/api/auth/login", { headers, data: { email: process.env.ADMIN_TEST_EMAIL, password: process.env.ADMIN_TEST_PASSWORD } })).ok()).toBe(true);
    expect((await customer.post("/api/auth/login", { headers, data: { email, password } })).ok()).toBe(true);
    await page.goto(`/admin/classes/${activity.id}`);
    await expect(page.getByRole("heading", { name: "Add materials & recordings", exact: true })).toHaveCount(0);
    await page.getByRole("navigation", { name: "Class workspace" }).getByRole("link", { name: "Materials & recordings" }).click();
    await expect(page).toHaveURL(`/admin/classes/${activity.id}/resources`);
    await expect(page.getByRole("heading", { name: "Email participants" })).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    const largePdf = Buffer.alloc(5 * 1024 * 1024);
    largePdf.write("%PDF-1.4\n%%EOF");
    const notes = { name: "Workshop notes.pdf", mimeType: "application/pdf", buffer: largePdf };
    const worksheet = { name: "Worksheet.pdf", mimeType: "application/pdf", buffer: largePdf };
    const picker = page.getByLabel("PDF files");
    const uploadPanel = page.getByRole("region", { name: "Add materials & recordings" });
    await picker.setInputFiles([notes, { ...worksheet, buffer: Buffer.from("Not a PDF") }]);
    await page.getByRole("button", { name: "Add drafts", exact: true }).click();
    await expect(uploadPanel.getByText(/Could not upload Worksheet\.pdf/)).toBeVisible();
    expect(await db.select().from(classResources).where(eq(classResources.classId, activity.id))).toHaveLength(0);
    await picker.setInputFiles([notes, worksheet]);
    await expect(page.getByRole("list", { name: "Selected PDFs" })).toContainText("Worksheet.pdf");
    await page.getByRole("button", { name: "Add drafts", exact: true }).click();
    await expect(uploadPanel.getByText("2 drafts added.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Worksheet", exact: true })).toBeVisible();
    const preview = page.getByRole("link", { name: "Workshop notes", exact: true });
    await expect(preview).toBeVisible();
    const href = (await preview.getAttribute("href"))!;
    resourceId = href.split("/").pop();
    expect((await customer.get(href)).status()).toBe(404);
    expect((await page.request.get(href)).status()).toBe(200);
    const resourceRow = page.getByRole("listitem").filter({ hasText: "Workshop notes" });
    await resourceRow.getByRole("button", { name: "Publish", exact: true }).click();
    await expect(resourceRow.getByRole("button", { name: "Unpublish" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Send materials", exact: true })).toBeEnabled();
    const download = await customer.get(href);
    expect(download.status()).toBe(200);
    expect(download.headers()["cache-control"]).toContain("no-store");
    expect((await download.body()).toString()).toContain("%PDF-");
    expect((await customer.get(`/account/bookings/${booking.id}`)).status()).toBe(200);
    await db.update(bookings).set({ status: "CANCELLED" }).where(eq(bookings.id, booking.id));
    expect((await customer.get(href)).status()).toBe(404);
    expect((await customer.post("/api/admin/class-resources", { headers, multipart: { classId: activity.id, action: "publish", resourceId: resourceId! } })).status()).toBe(403);
    await resourceRow.getByRole("button", { name: "Unpublish" }).click();
    await expect(resourceRow.getByRole("button", { name: "Publish", exact: true })).toBeVisible();
    await page.getByRole("combobox", { name: "What are you adding?", exact: true }).selectOption("RECORDING");
    await page.getByRole("textbox", { name: "Recording title", exact: true }).fill("Session replay");
    await page.getByRole("textbox", { name: "Recording URL" }).fill("https://video.example.com/private-replay");
    await page.getByRole("button", { name: "Add draft", exact: true }).click();
    const recordingRow = page.getByRole("listitem").filter({ hasText: "Session replay" });
    await recordingRow.getByRole("button", { name: "Publish", exact: true }).click();
    await expect(recordingRow.getByRole("button", { name: "Unpublish" })).toBeVisible();
    await db.update(bookings).set({ status: "CONFIRMED" }).where(eq(bookings.id, booking.id));
    const recordingHref = (await recordingRow.getByRole("link", { name: "Session replay" }).getAttribute("href"))!;
    const recording = await customer.get(recordingHref, { maxRedirects: 0 });
    expect(recording.status()).toBe(302);
    expect(recording.headers().location).toBe("https://video.example.com/private-replay");
    await db.update(bookings).set({ userId: null }).where(eq(bookings.id, booking.id));
    expect((await customer.get(recordingHref, { maxRedirects: 0 })).status()).toBe(404);
  } finally {
    const drafts = await db.select({ id: classResources.id }).from(classResources).where(eq(classResources.classId, activity.id));
    if (drafts.length) {
      const { version } = await (await page.request.get("/api/version")).json();
      for (const draft of drafts) {
        await page.request.post("/api/admin/class-resources", { headers: { origin: "http://127.0.0.1:3100", "x-app-version": version }, multipart: { classId: activity.id, action: "remove", resourceId: draft.id } });
      }
    }
    await customer.dispose();
    await db.delete(bookings).where(eq(bookings.id, booking.id));
    await db.delete(user).where(eq(user.id, id));
    await db.delete(classes).where(eq(classes.id, activity.id));
    await db.delete(categories).where(eq(categories.id, category.id));
  }
});
