import { EmailLayout, EmailText } from "./_components/layout";
import type { ClassEmailMessage } from "@/server/email/class-email";
import { resourceTemplateLabels } from "@/server/email/class-email";

export default function ClassEmail({ name, template, classTitle, url, eventDate, eventLocation, meetingLink, attendanceInfo }: ClassEmailMessage) {
  const description = {
    MATERIALS: "We’ve attached the class materials as PDFs. You can also find them under My bookings.",
    RECORDING: "You can watch the class recording under My bookings.",
    BOTH: "We’ve attached the class materials as PDFs. Sign in to My bookings to watch the recording.",
  }[template];
  return <EmailLayout title={`${resourceTemplateLabels[template]} ready`} name={name} href={url} action="View class resources">
    <EmailText><strong>{classTitle}</strong></EmailText>
    {eventDate && <EmailText><strong>Date &amp; time:</strong> {eventDate}</EmailText>}
    {eventLocation && <EmailText><strong>Location:</strong> {eventLocation}</EmailText>}
    {meetingLink && <EmailText><strong>Meeting link:</strong> <a href={meetingLink}>{meetingLink}</a></EmailText>}
    {attendanceInfo && <EmailText style={{ whiteSpace: "pre-line" }}>{attendanceInfo}</EmailText>}
    <EmailText>{description}</EmailText>
  </EmailLayout>;
}
