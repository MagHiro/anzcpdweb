import { EmailText as Text } from "./_components/layout";
import { EmailLayout } from "./_components/layout";
import { EventScheduleLines } from "./_components/event-schedule";
import type { EventSchedule } from "../server/email/event-schedule";

type Props = { name?: string; classTitle?: string; schedule?: EventSchedule; classDate?: string; classTimezone?: string; bookingReference?: string; amount?: string; detailUrl?: string; meetingLink?: string };
export default function BookingConfirmation({ name = "Alex", classTitle = "Migration practice workshop", schedule, classDate, classTimezone, bookingReference = "B-EXAMPLE", amount = "AUD 120.00", detailUrl = "https://www.anzmigrationacademy.com/account/bookings", meetingLink }: Props) {
  return <EmailLayout title="Your booking is confirmed" name={name} href={detailUrl} action="View booking details">
    <Text>Your place is confirmed for the following activity.</Text>
    <Text><strong>{classTitle}</strong><br />
      {schedule ? <><EventScheduleLines schedule={schedule} /><br /></> : classDate && <>Starts: {classDate}{classTimezone && ` (${classTimezone})`}<br /></>}
      Booking reference: {bookingReference}<br />Amount paid: {amount}
    </Text>
    {meetingLink && <Text>Meeting link: <a href={meetingLink}>{meetingLink}</a></Text>}
    <Text>You can view your booking and activity details using the link below.</Text>
  </EmailLayout>;
}
