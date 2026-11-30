"use client";

import type { Building, Unit } from "../../lib/directory";
import { upcomingSacramentMeetings } from "../../lib/sacrament-locator";
import type { visitClock } from "../../lib/visits";
import { MeetingLocator } from "../meeting-locator";

export function SacramentLocator({ units, buildings, initialClock }: {
  units: Unit[];
  buildings: Building[];
  initialClock: ReturnType<typeof visitClock>;
}) {
  return <MeetingLocator title="Sacrament Locator"
    description="Upcoming Sunday meetings based on regular ward and branch schedules. Times are Mountain Time."
    emptyMessage="No sacrament meeting times have been entered for the units you can view."
    getCities={(clock) => upcomingSacramentMeetings(units, buildings, clock)} initialClock={initialClock} />;
}
