import { formatBuildingAddress, hasSacramentMeeting, unitNameWithType, type Building, type Unit } from "./directory";
import { groupLocatorMeetings, nextWeeklyMeetingDate } from "./meeting-locator";
import { timeToMinute, type visitClock } from "./visits";

export function upcomingSacramentMeetings(units: readonly Unit[], buildings: readonly Building[], clock: ReturnType<typeof visitClock>) {
  const buildingsById = new Map(buildings.map((building) => [building.id, building]));
  return groupLocatorMeetings(units.flatMap((unit) => {
    if (!hasSacramentMeeting(unit.kind) || !unit.sacrament_meeting_time) return [];
    const minute = timeToMinute(unit.sacrament_meeting_time);
    const building = buildingsById.get(unit.building_id ?? "");
    return [{
      id: unit.id, href: `/units/${unit.id}`, name: unitNameWithType(unit),
      address: building ? formatBuildingAddress(building) : null, city: building?.city ?? "", state: building?.state,
      minute, date: nextWeeklyMeetingDate(0, minute, clock), confirmedYear: unit.meeting_times_confirmed_year ?? null,
    }];
  }));
}
