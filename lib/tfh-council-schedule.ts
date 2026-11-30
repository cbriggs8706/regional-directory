import { hasSacramentMeeting, type Unit } from "./directory";
import { formatVisitTime, timeToMinute } from "./visits";

export const tfhCouncilLabel = "T&FH Coordinating Council";
export const tfhCouncilScheduleMaxLength = 200;

export function tfhCouncilSchedule(unit?: Unit) {
  if (!unit || !hasSacramentMeeting(unit.kind)) return null;
  if (unit.tfh_coordinating_council_schedule !== undefined) return unit.tfh_coordinating_council_schedule;
  const time = unit.tfh_coordinating_council_time;
  return time ? formatVisitTime(timeToMinute(time)) : null;
}
