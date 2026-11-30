"use client";

import { upcomingInterfaithMeetings, type InterfaithLocatorRow } from "../../lib/interfaith-locator";
import type { visitClock } from "../../lib/visits";
import { MeetingLocator } from "../meeting-locator";

export function InterfaithLocator({ rows, loadError, initialClock }: {
  rows: InterfaithLocatorRow[];
  loadError: string | null;
  initialClock: ReturnType<typeof visitClock>;
}) {
  return <MeetingLocator title="Interfaith Locator"
    description="Upcoming weekly meetings with a set day and start time. Times are Mountain Time."
    emptyMessage="No weekly Interfaith meetings with a set day and start time are available."
    loadError={loadError} getCities={(clock) => upcomingInterfaithMeetings(rows, clock)} initialClock={initialClock} />;
}
