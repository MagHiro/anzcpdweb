import { and, eq, exists, gt, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { bookings, classPromoCodes, payments, user, type classes } from "@/db/schema";
import type { Database } from "@/lib/db";

export type PromoQuote = { promoCodeId: string; discountMinorUnits: number; amount: number; currency: string; requiresAccount: boolean };
export type PromoInput = { code: string } | { linkToken: string };
export type PromoAccount = { userId: string; bookingEmail?: string };

export class BookingQuoteError extends Error {}

export const unavailablePromo = "This promo is unavailable for this booking. Check the code or link and try again.";

// Paid (including refunded) and fully discounted bookings count permanently.
// Pending payments keep their place until Stripe confirms a terminal failure.
export const promoUsageCount = sql<number>`(${sql`
  SELECT count(*)::int
  FROM ${bookings}
  INNER JOIN ${payments} ON ${payments.bookingId} = ${bookings.id}
  WHERE ${bookings.promoCodeId} = ${classPromoCodes.id} AND ${payments.status} <> 'FAILED'
`})`;

export async function getBookingPromo(
  db: Pick<Database, "select">,
  activity: Pick<typeof classes.$inferSelect, "id" | "promoMode" | "priceMinorUnits" | "currency">,
  input?: PromoInput,
  { now = new Date(), account }: { now?: Date; account?: PromoAccount } = {},
) {
  if (activity.promoMode === "DISABLED" || activity.priceMinorUnits === 0 || (!input && !account)) return null;
  if (input && "code" in input && activity.promoMode !== "CODE_AND_LINK") return null;

  const qualifyingBooking = account && db.select({ id: bookings.id }).from(user)
    .innerJoin(bookings, eq(bookings.userId, user.id))
    .where(and(
      eq(user.id, account.userId),
      eq(user.emailVerified, true),
      account.bookingEmail === undefined ? undefined : eq(sql`lower(${user.email})`, account.bookingEmail.toLowerCase()),
      eq(bookings.classId, classPromoCodes.requiredClassId),
      inArray(bookings.status, ["CONFIRMED", "PARTIALLY_REFUNDED"]),
    ));

  const matchingPromos = await db.select({
    id: classPromoCodes.id,
    code: classPromoCodes.code,
    type: classPromoCodes.discountType,
    value: classPromoCodes.discountValue,
    requiredClassId: classPromoCodes.requiredClassId,
  })
    .from(classPromoCodes)
    .where(and(
      eq(classPromoCodes.classId, activity.id),
      input && ("code" in input ? eq(classPromoCodes.code, input.code) : eq(classPromoCodes.linkToken, input.linkToken)),
      eq(classPromoCodes.isActive, true),
      lte(classPromoCodes.validFrom, now),
      gt(classPromoCodes.validUntil, now),
      or(input && isNull(classPromoCodes.requiredClassId), qualifyingBooking && exists(qualifyingBooking)),
      sql`(${classPromoCodes.maxUses} IS NULL OR ${promoUsageCount} < ${classPromoCodes.maxUses})`,
    ))
    .orderBy(classPromoCodes.id);

  let best: { quote: PromoQuote; code: string } | null = null;
  for (const promo of matchingPromos) {
    const discountMinorUnits = promo.type === "PERCENT"
      ? Math.round(activity.priceMinorUnits * promo.value / 100)
      : Math.min(activity.priceMinorUnits, promo.value);
    const amount = activity.priceMinorUnits - discountMinorUnits;
    // Stripe's minimum card charge is 50 cents in AUD and NZD.
    if (discountMinorUnits === 0 || (amount > 0 && amount < 50) || (best && amount >= best.quote.amount)) continue;
    best = { code: promo.code, quote: { promoCodeId: promo.id, discountMinorUnits, amount, currency: activity.currency, requiresAccount: promo.requiredClassId !== null } };
  }
  return best;
}
