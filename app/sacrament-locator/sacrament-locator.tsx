"use client";

import { useMemo, useState } from "react";
import type { Building, Unit } from "../../lib/directory";
import { sacramentCityOptions, sacramentTimeWindow, upcomingSacramentMeetings } from "../../lib/sacrament-locator";
import { formatVisitTime, type visitClock } from "../../lib/visits";
import { cityLabel, LocatorSchedule, useLocatorClock } from "../meeting-locator";
import { SacramentMap } from "./sacrament-map";

export function SacramentLocator({ units, buildings, initialClock }: {
  units: Unit[];
  buildings: Building[];
  initialClock: ReturnType<typeof visitClock>;
}) {
  const clock = useLocatorClock(initialClock);
  const cities = useMemo(() => upcomingSacramentMeetings(units, buildings, clock), [units, buildings, clock]);
  const groups = useMemo(() => sacramentCityOptions(cities), [cities]);
  const [selection, setSelection] = useState<{ city: string; council: string } | null>(null);
  const [time, setTime] = useState("");

  const city = cities.find(({ key }) => key === selection?.city) ?? cities[0];
  const council = groups.find(({ id, cities }) => id === selection?.council && cities.includes(city))
    ?? groups.find(({ cities }) => cities.includes(city));
  const availableTimes = [...new Set(city?.dates.flatMap(({ meetings }) =>
    meetings.map(({ minute }) => sacramentTimeWindow(minute))))].sort((a, b) => a - b);
  const dates = city?.dates.map(({ date, meetings }) => ({
    date,
    meetings: time === "" ? meetings : meetings.filter(({ minute }) => sacramentTimeWindow(minute) === Number(time)),
  })).filter(({ meetings }) => meetings.length > 0) ?? [];

  return <section className="sacrament-locator" aria-labelledby="meeting-locator-heading">
    <div className="section-heading">
      <div>
        <h1 id="meeting-locator-heading">Sacrament Locator</h1>
        <p>Find upcoming Sunday meetings by city and start time. Times are Mountain Time.</p>
      </div>
    </div>

    {city && council ? <>
      <div className="locator-filters">
        <label>
          <span>City</span>
          <select value={JSON.stringify([council.id, city.key])} onChange={(event) => {
            const [council, cityKey] = JSON.parse(event.currentTarget.value) as [string, string];
            setSelection({ city: cityKey, council });
          }}>
            {groups.map((group) => <optgroup key={group.id} label={group.label}>
              {group.cities.map((option) => {
                const value = JSON.stringify([group.id, option.key]);
                return <option key={value} value={value}>{cityLabel(option)}</option>;
              })}
            </optgroup>)}
          </select>
        </label>
        <label>
          <span>Meeting start time</span>
          <select value={time} onChange={(event) => setTime(event.currentTarget.value)}>
            <option value="">All times</option>
            {time !== "" && !availableTimes.includes(Number(time)) && <option value={time}>{timeLabel(Number(time))}</option>}
            {availableTimes.map((minute) => <option key={minute} value={minute}>{timeLabel(minute)}</option>)}
          </select>
        </label>
      </div>
      {dates.length > 0 ? <>
        {time !== "" && <SacramentMap meetings={dates.flatMap(({ meetings }) => meetings)} />}
        <LocatorSchedule label={cityLabel(city)} dates={dates} />
      </> : <p className="notice" role="status">No sacrament meetings start during this time in {cityLabel(city)}.</p>}
    </> : <p className="notice">No sacrament meeting times have been entered for the units you can view.</p>}
  </section>;
}

function timeLabel(minute: number) {
  return `${formatVisitTime(minute)}–${formatVisitTime(minute + 60)}`;
}
