import { formatDateTime } from "@/lib/utils";

export type EventSchedule = { start: string; end: string; timezone: string };

export function formatEventSchedule({ startAt, endAt, timezone }: { startAt: Date; endAt: Date; timezone: string }): EventSchedule {
  return { start: formatDateTime(startAt, timezone), end: formatDateTime(endAt, timezone), timezone };
}
