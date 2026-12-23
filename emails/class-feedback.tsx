import type { ClassFeedbackMessage } from "../server/email/feedback";
import { EventScheduleLines } from "./_components/event-schedule";
import { EmailLayout, EmailText } from "./_components/layout";

export default function ClassFeedback({ name, classTitle, schedule, url }: ClassFeedbackMessage) {
  return <EmailLayout title="How was your class?" name={name.trim().split(/\s+/)[0]} salutation="Hi" href={url} action="Share your feedback">
    <EmailText>Thank you for joining us for <strong>{classTitle}</strong>.</EmailText>
    <EmailText><EventScheduleLines schedule={schedule} /></EmailText>
    <EmailText>We’d love to hear about your experience. Please take a moment to complete our short feedback form. Your comments help us improve future classes.</EmailText>
    <EmailText>Sign in or create an account using the email address you booked with.</EmailText>
    <EmailText>Kind regards,<br />ANZ Migration Academy Team<br />
      <a href="tel:+61283808833">+61 2 8380 8833</a><br />
      <a href="mailto:info@anzmigrationacademy.com">info@anzmigrationacademy.com</a><br />
      <a href="https://www.anzmigrationacademy.com">www.anzmigrationacademy.com</a>
    </EmailText>
  </EmailLayout>;
}
