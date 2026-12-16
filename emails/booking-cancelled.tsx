import { EmailText as Text } from "./_components/layout";
import { EmailLayout } from "./_components/layout";
import { EventScheduleLines } from "./_components/event-schedule";
import type { EventSchedule } from "../server/email/event-schedule";

type Props = { name?: string; classTitle?: string; schedule?: EventSchedule; bookingReference?: string; reason?: string; detailUrl?: string };
export default function BookingCancelled({ name = "Alex", classTitle = "Migration practice workshop", schedule, bookingReference = "B-EXAMPLE", reason = "The class has been cancelled. Any refund is handled separately.", detailUrl = "https://www.anzmigrationacademy.com/account/bookings" }: Props) {
  return <EmailLayout title="Your booking has been cancelled" name={name} href={detailUrl} action="View class information">
    <Text><strong>{classTitle}</strong><br />Reference: {bookingReference}</Text>
    {schedule && <Text><strong>Original schedule</strong><br /><EventScheduleLines schedule={schedule} /></Text>}
    <Text>{reason}</Text>
  </EmailLayout>;
}
