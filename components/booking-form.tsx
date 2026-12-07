"use client";

import { startTransition, useActionState, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { createBookingCheckoutAction, previewBookingPromoAction, type BookingActionState } from "@/server/actions/booking";
import { ActivityDetailIcon, Button, Field, FormNotice, Select, TextArea, TextInput } from "@/components/ui";
import type { PromoInput, PromoQuote } from "@/server/bookings/promos";
import { ArrowRight, CloseIcon, Video } from "@/components/icon";
import { Turnstile } from "@/components/turnstile";
import { getIdentifierLabel } from "@/lib/domain/countries";
import { formatMoney } from "@/lib/utils";
import { VisitorTime } from "@/components/visitor-time";

export type BookingClass = Pick<NonNullable<import("@/server/catalogue/queries").PublicClass>,
  "slug" | "country" | "title" | "startAt" | "timezone" | "deliveryFormat" | "venueName" | "venueAddress" |
  "priceMinorUnits" | "currency" | "professionalIdentifierRequired"
>;
const initialState: BookingActionState = { ok: false };

type AppliedPromo = PromoInput & { quote: PromoQuote };

function BookingPrice({ amount, currency, promo, automaticDiscount, review = false }: {
  amount: number;
  currency: string;
  promo?: { quote: PromoQuote; code?: string };
  automaticDiscount: boolean;
  review?: boolean;
}) {
  const discount = promo?.quote.discountMinorUnits ?? 0;
  return <dl className="booking-price" aria-live={review ? undefined : "polite"}>
    {promo && <>
      <div><dt>Original price</dt><dd>{formatMoney(amount + discount, currency)}</dd></div>
      <div className="booking-price-discount">
        <dt>{automaticDiscount ? "Previous-class discount" : "Promo discount"}{promo.code && <small>{promo.code}</small>}</dt>
        <dd>−{formatMoney(discount, currency)}</dd>
      </div>
    </>}
    <div className="booking-price-total">
      <dt>Total to pay</dt>
      <dd>{amount === 0 && !promo && !review ? "Free" : formatMoney(amount, currency)}</dd>
    </div>
  </dl>;
}

export function BookingForm({ classRecord, siteKey, accountEmail, signInHref, allowManualPromo, automaticPromo, linkedPromo, invalidPromoLink }: {
  classRecord: BookingClass;
  siteKey?: string;
  accountEmail?: string;
  signInHref?: string;
  allowManualPromo: boolean;
  automaticPromo?: PromoQuote;
  linkedPromo?: AppliedPromo;
  invalidPromoLink: boolean;
}) {
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileAttempt, setTurnstileAttempt] = useState(0);
  const [state, formAction, pending] = useActionState(async (previous: BookingActionState, data: FormData) => {
    const result = await createBookingCheckoutAction(previous, data);
    if (!result.ok) {
      setTurnstileToken("");
      setTurnstileAttempt(attempt => attempt + 1);
      if (result.fieldErrors?.turnstileToken) dialog.current?.close();
    }
    return result;
  }, initialState);
  const [selectedPromo, setSelectedPromo] = useState(linkedPromo && (!automaticPromo || linkedPromo.quote.amount <= automaticPromo.amount) ? linkedPromo : undefined);
  const [promoDraft, setPromoDraft] = useState("");
  const [promoError, setPromoError] = useState("");
  const [promoPending, setPromoPending] = useState(false);
  const [dietaryRestrictions, setDietaryRestrictions] = useState("");
  const [review, setReview] = useState<{ name: string; email: string } | null>(null);
  const [reviewError, setReviewError] = useState("");
  const [attempted, setAttempted] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const promoDisclosure = useRef<HTMLDetailsElement>(null);
  const reviewButton = useRef<HTMLButtonElement>(null);
  const continueButton = useRef<HTMLButtonElement>(null);
  const reviewTitleId = useId();
  const [idempotencyKey] = useState(() => typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : "00000000-0000-4000-8000-000000000000");
  useEffect(() => { if (state.ok && state.checkoutUrl) window.location.assign(state.checkoutUrl); }, [state]);
  useEffect(() => { if (review && !dialog.current?.open) dialog.current?.showModal(); }, [review]);
  const venueName = classRecord.venueName?.trim();
  const venueAddress = classRecord.venueAddress?.trim();
  const promo = selectedPromo ?? (automaticPromo && { quote: automaticPromo });
  const automaticDiscount = Boolean(automaticPromo && !selectedPromo);
  const amount = promo?.quote.amount ?? classRecord.priceMinorUnits;
  const currency = promo?.quote.currency ?? classRecord.currency;
  const free = amount === 0;
  const requiredEmail = promo?.quote.requiresAccount ? accountEmail : undefined;
  const classTime = { startAt: new Date(classRecord.startAt).toISOString(), timezone: classRecord.timezone, allowConversion: classRecord.deliveryFormat === "ONLINE" };
  const busy = pending || state.ok;
  const closeReview = () => { if (!busy) dialog.current?.close(); };
  async function applyPromo() {
    if (!promoDraft.trim() || promoPending || busy) return;
    setPromoPending(true);
    setPromoError("");
    try {
      const result = await previewBookingPromoAction(classRecord.slug, promoDraft);
      if ("error" in result) setPromoError(result.error);
      else if (automaticPromo && result.quote.amount >= automaticPromo.amount) {
        setPromoError("Your previous-class discount already gives you the same or a lower price.");
        setPromoDraft("");
      } else {
        setSelectedPromo({ code: promoDraft.trim().toUpperCase(), quote: result.quote });
        setPromoDraft("");
      }
    } catch {
      setPromoError("The promo code could not be checked. Please try again.");
    } finally {
      setPromoPending(false);
    }
  }

  return <form method="post" className="booking-form" onSubmit={event => {
    event.preventDefault();
    const form = event.currentTarget;
    if (busy || promoPending || !form.reportValidity()) return;
    if (!selectedPromo && allowManualPromo && promoDraft.trim()) {
      if (promoDisclosure.current) promoDisclosure.current.open = true;
      setPromoError("Apply the promo code or clear the field before reviewing your booking.");
      return;
    }
    const data = new FormData(form);
    if (String(data.get("email")).trim().toLowerCase() !== String(data.get("emailConfirmation")).trim().toLowerCase()) {
      setReviewError("The email addresses must match."); return;
    }
    if (dialog.current?.open) {
      if ((event.nativeEvent as SubmitEvent).submitter !== continueButton.current) return;
      setAttempted(true);
      startTransition(() => formAction(data));
      return;
    }
    setAttempted(false);
    setReviewError(""); setReview({ name: String(data.get("fullName")), email: String(data.get("email")) });
  }}>
    <input type="hidden" name="classSlug" value={classRecord.slug} />
    <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
    <input type="hidden" name="turnstileToken" value={turnstileToken} />
    <input type="hidden" name="expectedAmount" value={amount} />
    <input type="hidden" name="expectedCurrency" value={currency} />
    {promo && <>
      <input type="hidden" name="promoCodeId" value={promo.quote.promoCodeId} />
      {selectedPromo && ("code" in selectedPromo ? <input type="hidden" name="promoCode" value={selectedPromo.code} /> : <input type="hidden" name="promoLink" value={selectedPromo.linkToken} />)}
    </>}
    <aside className="booking-summary" aria-labelledby="booking-class-title">
      <div className="booking-summary-header">
        <p className="booking-kicker">Booking summary</p>
        <h2 id="booking-class-title">{classRecord.title}</h2>
        <div className="booking-summary-meta">
          <div><ActivityDetailIcon kind="calendar" /><VisitorTime {...classTime} /></div>
          {classRecord.deliveryFormat !== "ONLINE" && <div>
            <ActivityDetailIcon kind="location" />
            <div>
              <p>{venueName || "In person"}</p>
              {venueAddress && venueAddress !== venueName && <p className="booking-summary-location-note">{venueAddress}</p>}
              {!venueName && !venueAddress && <p className="booking-summary-location-note">Venue details will be provided after booking.</p>}
            </div>
          </div>}
          {classRecord.deliveryFormat !== "IN_PERSON" && <div>
            <Video className="mt-0.5" />
            <div>
              <p>{classRecord.deliveryFormat === "HYBRID" ? "Also available online" : "Online"}</p>
              <p className="booking-summary-location-note">Joining details are shared after booking.</p>
            </div>
          </div>}
        </div>
      </div>
      <div className="booking-summary-pricing">
        <BookingPrice amount={amount} currency={currency} promo={promo} automaticDiscount={automaticDiscount} />
        <div className="booking-summary-footer">
          <p className="booking-summary-note">{free ? "No payment required." : "Secure payment through Stripe."}</p>
          {selectedPromo && <button type="button" className="booking-promo-remove focus-ring" disabled={busy} onClick={() => setSelectedPromo(undefined)}>Remove discount</button>}
        </div>
      </div>
    </aside>
    <div className="booking-form-main">
    <FormNotice>{reviewError || (!state.fieldErrors?.turnstileToken && state.error)}</FormNotice>
    {invalidPromoLink && <FormNotice tone="info">This promo link is unavailable. No discount has been applied from the link.</FormNotice>}
    {signInHref && <FormNotice tone="info">Booked a previous class? <Link className="underline" href={signInHref}>Sign in</Link> to check for an automatic discount.</FormNotice>}
    <section className="booking-form-section" aria-labelledby="attendee-heading">
      <h2 id="attendee-heading">Attendee details</h2>
      <p className="booking-section-intro">We’ll email your confirmation and receipt.</p>
      <div className="booking-attendee-fields">
        <Field label="Full name" required error={state.fieldErrors?.fullName}><TextInput name="fullName" autoComplete="name" required /></Field>
        <Field label={`${getIdentifierLabel(classRecord.country)}${classRecord.professionalIdentifierRequired ? "" : " (optional)"}`} required={classRecord.professionalIdentifierRequired} error={state.fieldErrors?.professionalIdentifier}><TextInput name="professionalIdentifier" inputMode={classRecord.country === "AU" ? "numeric" : "text"} placeholder={classRecord.country === "AU" ? "123456" : "IAA-12345"} required={classRecord.professionalIdentifierRequired} /></Field>
        <Field label={requiredEmail ? "Signed-in email" : "Email address"} className={requiredEmail ? "col-span-full" : undefined} hint={requiredEmail ? "Your discount is linked to this email address." : undefined} required={!requiredEmail} error={state.fieldErrors?.email ?? (requiredEmail ? state.fieldErrors?.emailConfirmation : undefined)}>
          <TextInput key={requiredEmail ?? "email"} name="email" type="email" autoComplete="email" required placeholder="you@example.com" defaultValue={requiredEmail} readOnly={Boolean(requiredEmail)} />
        </Field>
        {requiredEmail ? <input key="signed-in-confirmation" type="hidden" name="emailConfirmation" value={requiredEmail} /> :
          <Field label="Confirm email address" required error={state.fieldErrors?.emailConfirmation}>
            <TextInput name="emailConfirmation" type="email" autoComplete="email" required />
          </Field>}
      </div>
      {classRecord.deliveryFormat !== "ONLINE" && <div className="booking-dietary">
        <Field label="Dietary restrictions (optional)" className="booking-dietary-choice" hint={classRecord.deliveryFormat === "HYBRID" ? "Please answer if you’ll attend in person." : undefined} error={state.fieldErrors?.dietaryRestrictions}>
          <Select name="dietaryRestrictions" value={dietaryRestrictions} onChange={event => setDietaryRestrictions(event.target.value)}>
            <option value="">Select Yes or No</option>
            <option value="no">No</option>
            <option value="yes">Yes</option>
          </Select>
        </Field>
        {dietaryRestrictions === "yes" && <Field label="Please describe your dietary restrictions" required error={state.fieldErrors?.dietaryRestrictionDetails}>
          <TextArea name="dietaryRestrictionDetails" maxLength={500} required />
        </Field>}
      </div>}
    </section>
    {!selectedPromo && allowManualPromo && <details ref={promoDisclosure} className="booking-promo">
      <summary className="focus-ring">Have a promo code?</summary>
      <div className="booking-promo-entry">
        <Field label="Promo code" className="min-w-0 flex-1" error={promoError}>
          <TextInput value={promoDraft} disabled={busy || promoPending} maxLength={32} autoComplete="off"
            onChange={event => { setPromoDraft(event.target.value); setPromoError(""); }}
            onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); void applyPromo(); } }} />
        </Field>
        <Button type="button" variant="secondary" size="md" disabled={busy || promoPending || !promoDraft.trim()} onClick={applyPromo}>
          {promoPending ? "Checking…" : "Apply"}
        </Button>
      </div>
    </details>}
    <section className="booking-form-section booking-agreements" aria-labelledby="confirmation-heading">
      <h2 id="confirmation-heading">Booking terms</h2>
      <div className="booking-policy-list">
        <label><input type="checkbox" name="termsAccepted" required /><span>I agree to the <Link href="/terms" target="_blank">terms</Link>.</span></label>
        <label><input type="checkbox" name="refundPolicyAccepted" required /><span>I acknowledge the <Link href="/refund-policy" target="_blank">refund and cancellation policy</Link>.</span></label>
      </div>
      {!accountEmail && <label className="booking-account-option"><input type="checkbox" name="createAccountRequested" /><span>Create an account to manage my bookings.<small>We’ll email a setup link after {free ? "confirmation" : "payment"}.</small></span></label>}
    </section>
    <div className="booking-form-footer">
      {siteKey && <Turnstile key={turnstileAttempt} siteKey={siteKey} onToken={setTurnstileToken} compactOnNarrowScreens appearance="interaction-only" />}
      {state.fieldErrors?.turnstileToken && !turnstileToken && <FormNotice className="mb-3">{state.fieldErrors.turnstileToken}</FormNotice>}
      <button ref={reviewButton} type="submit" aria-haspopup="dialog" disabled={busy || promoPending} className="booking-submit focus-ring">Review booking <ArrowRight /></button>
    </div>
    <dialog ref={dialog} className="booking-review-dialog" aria-labelledby={reviewTitleId} onCancel={event => { event.preventDefault(); closeReview(); }} onClose={() => reviewButton.current?.focus()}>
      <div className="booking-review-heading"><h2 id={reviewTitleId}>Review your booking</h2><button type="button" className="booking-review-close focus-ring" aria-label="Close review" disabled={busy} onClick={closeReview}><CloseIcon /></button></div>
      {review && <>
        <section className="booking-review-class">
          <h3>{classRecord.title}</h3>
          <div className="booking-summary-date"><ActivityDetailIcon kind="calendar" /><VisitorTime {...classTime} /></div>
        </section>
        <dl className="booking-review-details">
          <div><dt>Attendee</dt><dd>{review.name}</dd></div>
          <div><dt>Confirmation email</dt><dd>{review.email}</dd></div>
        </dl>
        <BookingPrice amount={amount} currency={currency} promo={promo} automaticDiscount={automaticDiscount} review />
      </>}
      <FormNotice>{attempted && !busy ? state.error : undefined}</FormNotice>
      <div className="booking-review-actions">
        <button type="button" className="booking-review-edit focus-ring" disabled={busy} onClick={closeReview}>Edit details</button>
        <button ref={continueButton} type="submit" disabled={busy} className="booking-submit focus-ring">{busy ? "Reserving your place…" : free ? "Confirm booking" : "Continue to payment"}{!busy && <ArrowRight />}</button>
      </div>
    </dialog>
    </div>
  </form>;
}
