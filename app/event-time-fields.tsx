import type { EventTimes } from "../lib/event-times";
import { minuteToTime } from "../lib/visits";

export function EventTimeField({ boundary, minute, disabled }: {
  boundary: "start" | "end";
  minute?: number | null;
  disabled?: boolean;
}) {
  return <label>{boundary === "start" ? "Start time" : "End time"} <span className="optional">optional</span>
    <input type="time" name={`${boundary}_time`} disabled={disabled}
      defaultValue={minute == null ? "" : minuteToTime(minute)} />
  </label>;
}

export function EventTimeFields({ event, disabled }: { event?: EventTimes; disabled?: boolean }) {
  return <>
    <EventTimeField boundary="start" minute={event?.start_minute} disabled={disabled} />
    <EventTimeField boundary="end" minute={event?.end_minute} disabled={disabled} />
  </>;
}
