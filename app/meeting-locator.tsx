"use client";

import { useEffect, useState } from "react";
import type { LocatorMeeting } from "../lib/meeting-locator";
import { formatVisitTime, minuteToTime, visitClock } from "../lib/visits";
import { AddressLink } from "./address-link";
import { RouteLink } from "./route-navigation";
import { MeetingTimesStatus } from "./unit-facts";

const dateFormat = new Intl.DateTimeFormat("en-US", {
  weekday: "long", month: "long", day: "numeric", timeZone: "UTC",
});

export function cityLabel({ city, state }: { city: string; state: string }) {
  return city ? [city, state].filter(Boolean).join(", ") : "City not listed";
}

type CitySchedule = { dates: { date: string; meetings: LocatorMeeting[] }[] };

export function useLocatorClock(initialClock: ReturnType<typeof visitClock>) {
  const [clock, setClock] = useState(initialClock);

  useEffect(() => {
    function updateClock() {
      const now = visitClock();
      setClock((previous) => previous.today === now.today && previous.minute === now.minute ? previous : now);
    }
    updateClock();
    const interval = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(interval);
  }, []);

  return clock;
}

export function LocatorSchedule({ label, dates }: CitySchedule & { label: string }) {
  return <section className="panel locator-city" id="locator-city-schedule" aria-labelledby="locator-city-heading">
    <h2 id="locator-city-heading">{label}</h2>
    {dates.map(({ date, meetings }) => <div className="locator-date" key={date}>
      <h3><time dateTime={date}>{dateFormat.format(new Date(`${date}T00:00:00Z`))}</time></h3>
      <ul>
        {meetings.map(({ id, href, name, address, minute, meetingName, confirmedYear }) => <li className="locator-meeting" key={id}>
          <time dateTime={minuteToTime(minute)}>{formatVisitTime(minute)}</time>
          <div>
            <div className="locator-unit-heading">
              <RouteLink className="locator-unit" href={href} prefetch={false}>{name}</RouteLink>
              {confirmedYear !== undefined && <MeetingTimesStatus confirmedYear={confirmedYear} year={Number(date.slice(0, 4))} />}
            </div>
            {meetingName && <p className="locator-meeting-name">{meetingName}</p>}
            {address && <AddressLink address={address} />}
          </div>
        </li>)}
      </ul>
    </div>)}
  </section>;
}

export function MeetingLocator({ title, description, emptyMessage, loadError, getCities, initialClock }: {
  title: string;
  description: string;
  emptyMessage: string;
  loadError?: string | null;
  getCities: (clock: ReturnType<typeof visitClock>) => (CitySchedule & { key: string; city: string; state: string })[];
  initialClock: ReturnType<typeof visitClock>;
}) {
  const clock = useLocatorClock(initialClock);
  const [selectedCityKey, setSelectedCityKey] = useState<string | null>(null);
  const cities = getCities(clock);
  const activeCity = cities.find(({ key }) => key === selectedCityKey) ?? cities[0];

  return <section aria-labelledby="meeting-locator-heading">
    <div className="section-heading">
      <div>
        <h1 id="meeting-locator-heading">{title}</h1>
        <p>{description}</p>
      </div>
    </div>

    {loadError ? <p className="notice error" role="alert">{loadError}</p> : activeCity ? <>
      <div className="unit-page-switch locator-city-menu" role="group" aria-label="Select a city">
        {cities.map((city) => <button key={city.key} type="button" aria-pressed={city.key === activeCity.key}
          aria-controls="locator-city-schedule" onClick={() => setSelectedCityKey(city.key)}>{cityLabel(city)}</button>)}
      </div>
      <LocatorSchedule label={cityLabel(activeCity)} dates={activeCity.dates} />
    </> : <p className="notice">{emptyMessage}</p>}
  </section>;
}
