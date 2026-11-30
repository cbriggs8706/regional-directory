import { interfaithHref, type InterfaithMeeting, type InterfaithUnit } from "./interfaith";
import { groupLocatorMeetings, nextWeeklyMeetingDate } from "./meeting-locator";
import { timeToMinute, type visitClock } from "./visits";

export type InterfaithLocatorRow = Pick<InterfaithMeeting, "id" | "name" | "day_of_week" | "start_time"> & {
  interfaith_units: Pick<InterfaithUnit, "id" | "stake_id" | "name" | "address" | "city">;
};

function cityFromInterfaithAddress(address: string | null) {
  const parts = (address ?? "").split(/[,\n]/).map((part) => part.trim()).filter(Boolean);
  if (parts.length < 2) return "";
  const last = parts.at(-1)!;
  const stateAndZip = /\b[A-Z]{2}(?:\s+\d{5}(?:-\d{4})?)?$/;
  if (!stateAndZip.test(last)) return "";
  const city = last.replace(stateAndZip, "").trim() || (parts.length > 2 ? parts.at(-2)! : "");
  return /^\p{L}[^\d]*$/u.test(city) ? city : "";
}

export function upcomingInterfaithMeetings(rows: readonly InterfaithLocatorRow[], clock: ReturnType<typeof visitClock>) {
  return groupLocatorMeetings(rows.flatMap(({ id, name, day_of_week, start_time, interfaith_units: unit }) => {
    if (day_of_week === null) return [];
    const minute = timeToMinute(start_time);
    if (minute < 0 || minute >= 1440 || !Number.isFinite(minute)) return [];
    return [{
      id, name: unit.name, href: interfaithHref(unit), address: unit.address,
      city: unit.city?.trim() || cityFromInterfaithAddress(unit.address), meetingName: name,
      minute, date: nextWeeklyMeetingDate(day_of_week, minute, clock),
    }];
  }));
}
