import { formatBuildingAddress, hasSacramentMeeting, unitLineage, unitNameWithType, type Building, type Unit } from "./directory";
import { groupLocatorMeetings, nextWeeklyMeetingDate } from "./meeting-locator";
import { timeToMinute, type visitClock } from "./visits";

export function upcomingSacramentMeetings(units: readonly Unit[], buildings: readonly Building[], clock: ReturnType<typeof visitClock>) {
  const buildingsById = new Map(buildings.map((building) => [building.id, building]));
  const unitsById = new Map(units.map((unit) => [unit.id, unit]));
  return groupLocatorMeetings(units.flatMap((unit) => {
    if (!hasSacramentMeeting(unit.kind) || !unit.sacrament_meeting_time) return [];
    const minute = timeToMinute(unit.sacrament_meeting_time);
    if (!Number.isFinite(minute) || minute < 0 || minute >= 1440) return [];
    const building = buildingsById.get(unit.building_id ?? "");
    const council = unitLineage(unit, unitsById).find(({ kind }) => kind === "council");
    return [{
      id: unit.id, href: `/units/${unit.id}`, name: unitNameWithType(unit),
      address: building ? formatBuildingAddress(building) : null, city: building?.city ?? "", state: building?.state,
      minute, date: nextWeeklyMeetingDate(0, minute, clock), confirmedYear: unit.meeting_times_confirmed_year ?? null,
      buildingId: building?.id ?? null, council,
    }];
  }));
}

export type SacramentCity = ReturnType<typeof upcomingSacramentMeetings>[number];
export type SacramentMeeting = SacramentCity["dates"][number]["meetings"][number];

export function sacramentCityOptions(cities: SacramentCity[]) {
  const groups = new Map<string, { id: string; label: string; cities: SacramentCity[] }>();
  for (const city of cities) {
    const councils = new Map(city.dates.flatMap(({ meetings }) =>
      meetings.map(({ council }) => [council?.id ?? "", council] as const)));
    for (const [id, council] of councils) {
      const group = groups.get(id) ?? { id, label: council ? unitNameWithType(council) : "Other cities", cities: [] };
      group.cities.push(city);
      groups.set(id, group);
    }
  }
  return [...groups.values()].sort((a, b) => Number(!a.id) - Number(!b.id) || a.label.localeCompare(b.label));
}

export function sacramentTimeWindow(minute: number) {
  return Math.floor(minute / 60) * 60;
}
