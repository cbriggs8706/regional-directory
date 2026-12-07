"use client";

import { MapPin } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { fitLocatorMap } from "../../lib/locator-map";
import type { SacramentMeeting } from "../../lib/sacrament-locator";
import { formatVisitTime } from "../../lib/visits";
import { AddressLink } from "../address-link";
import { RouteLink } from "../route-navigation";
import { locateSacramentBuildings } from "./map-actions";

type BuildingPoint = Awaited<ReturnType<typeof locateSacramentBuildings>>[number];

export function SacramentMap({ meetings }: { meetings: SacramentMeeting[] }) {
  const buildingKey = [...new Set(meetings.flatMap(({ buildingId }) => buildingId ? [buildingId] : []))].sort().join(",");
  return <section className="panel locator-map-panel" aria-labelledby="locator-map-heading">
    <h2 id="locator-map-heading">Meeting locations</h2>
    {buildingKey ? <BuildingMap key={buildingKey} buildingKey={buildingKey} meetings={meetings} />
      : <p className="muted">These meetings don’t have building addresses to place on the map.</p>}
  </section>;
}

function BuildingMap({ buildingKey, meetings }: { buildingKey: string; meetings: SacramentMeeting[] }) {
  const [points, setPoints] = useState<BuildingPoint[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const viewport = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    const ids = buildingKey.split(",");
    const requests = Array.from({ length: Math.ceil(ids.length / 50) }, (_, index) =>
      locateSacramentBuildings(ids.slice(index * 50, (index + 1) * 50)));
    void Promise.allSettled(requests).then((results) => {
      if (active) setPoints(results.flatMap((result) => result.status === "fulfilled" ? result.value : []));
    });
    return () => { active = false; };
  }, [buildingKey, attempt]);

  const hasPoints = Boolean(points?.length);
  useEffect(() => {
    const element = viewport.current;
    if (!element || !hasPoints) return;
    const observer = new ResizeObserver(([{ contentRect }]) => {
      setSize({ width: contentRect.width, height: contentRect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [hasPoints]);

  if (!points) return <p className="muted" role="status">Loading meeting locations…</p>;
  if (!points.length) return <div className="locator-map-message">
    <p className="muted" role="status">The map couldn’t locate these buildings. Open an address in the meeting list for directions.</p>
    <button className="button" type="button" onClick={() => { setPoints(null); setAttempt((value) => value + 1); }}>Retry map</button>
  </div>;

  const locations = new Map<string, { point: BuildingPoint; meetings: SacramentMeeting[] }>();
  const pointsById = new Map(points.map((point) => [point.id, point]));
  for (const meeting of meetings) {
    const point = meeting.buildingId ? pointsById.get(meeting.buildingId) : undefined;
    if (!point) continue;
    const key = `${point.latitude},${point.longitude}`;
    const location = locations.get(key) ?? { point, meetings: [] };
    location.meetings.push(meeting);
    locations.set(key, location);
  }

  const map = size.width && size.height ? fitLocatorMap([...locations.values()].map(({ point }) => point), size.width, size.height) : null;
  const selected = selectedId ? locations.get(selectedId) : undefined;
  const unmapped = meetings.length - [...locations.values()].reduce((count, location) => count + location.meetings.length, 0);

  return <>
    <div className="locator-map" ref={viewport} role="group" aria-label="Map of matching sacrament meetings">
      {map?.tiles.map(({ key, url, left, top }) =>
        // Tiles are already sized for their position on the map.
        // eslint-disable-next-line @next/next/no-img-element
        <img className="locator-map-tile" key={key} src={url} width={256} height={256} style={{ left, top }} alt="" />)}
      {map && [...locations].map(([key, location], index) =>
        <button type="button" className="locator-map-pin" key={key} style={map.pins[index]}
          aria-label={location.meetings.map(({ name }) => name).join(", ")} aria-pressed={selectedId === key}
          onClick={() => setSelectedId(selectedId === key ? null : key)}>
          <MapPin size={22} aria-hidden="true" />
          {location.meetings.length > 1 && <span>{location.meetings.length}</span>}
        </button>)}
      <a className="locator-map-attribution" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
        © OpenStreetMap contributors
      </a>
    </div>
    {selected && <ul className="locator-map-selection" aria-label="Meetings at selected pin">
      {selected.meetings.map(({ id, href, name, minute, address }) => <li key={id}>
        <RouteLink className="locator-unit" href={href} prefetch={false}>{name} · {formatVisitTime(minute)}</RouteLink>
        {address && <AddressLink address={address} />}
      </li>)}
    </ul>}
    {unmapped > 0 && <p className="muted" role="status">
      {unmapped === 1 ? "1 meeting could not be placed" : `${unmapped} meetings could not be placed`} on the map. All matching meetings are listed below.
    </p>}
  </>;
}
