import { z } from "zod";
import { formatVisitTime, timeToMinute } from "./visits";

export type EventTimes = { start_minute: number | null; end_minute: number | null };

const eventMinute = z.int().min(0).max(1439).nullable().optional();
export const eventTimeFields = { start_minute: eventMinute, end_minute: eventMinute };

export function readEventTimes(form: FormData): EventTimes {
  function read(name: string) {
    const time = form.get(name);
    return typeof time === "string" && time !== "" ? timeToMinute(time) : null;
  }
  return { start_minute: read("start_time"), end_minute: read("end_time") };
}

export function eventScheduleError(startDate: string, endDate: string | null, times: Partial<EventTimes>) {
  const { start_minute, end_minute } = times;
  if (endDate && endDate < startDate) return "End date must be on or after the start date.";
  if (end_minute != null) {
    if (start_minute == null) return "Enter a start time before adding an end time.";
    if ((endDate ?? startDate) === startDate && end_minute <= start_minute) {
      return "End time must be after the start time for events on the same day.";
    }
  }
  return null;
}

export function eventTimeLabel(start?: number | null, end?: number | null) {
  if (start == null) return end == null ? null : `Ends at ${formatVisitTime(end)}`;
  return end == null ? formatVisitTime(start) : `${formatVisitTime(start)} – ${formatVisitTime(end)}`;
}

export function timedEventLabel(startDate: string, endDate: string, times: EventTimes, formatDate: (date: string) => string) {
  const { start_minute, end_minute } = times;
  if (start_minute == null) return null;
  const start = formatDate(startDate);
  if (startDate === endDate) return `${start} · ${eventTimeLabel(start_minute, end_minute)}`;
  const end = formatDate(endDate);
  return `${start}, ${formatVisitTime(start_minute)} – ${end}${end_minute == null ? "" : `, ${formatVisitTime(end_minute)}`}`;
}
