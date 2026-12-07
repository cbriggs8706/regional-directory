import { offsetDate, type visitClock } from "./visits";

export type LocatorMeeting = {
  id: string;
  name: string;
  href: string;
  address: string | null;
  minute: number;
  meetingName?: string;
  confirmedYear?: number | null;
};

export function nextWeeklyMeetingDate(day: number, start: number, { today, minute }: ReturnType<typeof visitClock>) {
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const daysAhead = (day - weekday + 7) % 7;
  return offsetDate(today, daysAhead === 0 && start < minute ? 7 : daysAhead);
}

export function groupLocatorMeetings<Meeting extends LocatorMeeting>(entries: (Meeting & { city: string; state?: string; date: string })[]) {
  type MeetingDetails = Omit<Meeting, "city" | "state" | "date">;
  type CitySchedule = { key: string; city: string; state: string; dates: Map<string, MeetingDetails[]> };
  const cities = new Map<string, CitySchedule>();
  for (const { city: rawCity, state: rawState, date, ...meeting } of entries) {
    const city = rawCity.trim();
    const state = city ? rawState?.trim().toUpperCase() ?? "" : "";
    const key = `${city.toLowerCase()}|${state}`;
    const group = cities.get(key) ?? { key, city, state, dates: new Map<string, MeetingDetails[]>() };
    const meetings = group.dates.get(date) ?? [];
    meetings.push(meeting);
    group.dates.set(date, meetings);
    cities.set(key, group);
  }
  return [...cities.values()]
    .sort((a, b) => Number(!a.city) - Number(!b.city) || a.city.localeCompare(b.city) || a.state.localeCompare(b.state))
    .map(({ dates, ...city }) => ({
      ...city,
      dates: [...dates].sort(([a], [b]) => a.localeCompare(b)).map(([date, meetings]) => ({
        date,
        meetings: meetings.sort((a, b) => a.minute - b.minute || a.name.localeCompare(b.name)
          || (a.meetingName ?? "").localeCompare(b.meetingName ?? "")),
      })),
    }));
}
