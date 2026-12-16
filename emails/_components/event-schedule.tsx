import type { EventSchedule } from "../../server/email/event-schedule";

export function EventScheduleLines({ schedule }: { schedule: EventSchedule }) {
  return <><strong>Starts:</strong> {schedule.start} ({schedule.timezone})<br /><strong>Ends:</strong> {schedule.end} ({schedule.timezone})</>;
}
