"use client";

import { ChevronRight, Handshake } from "lucide-react";
import { useId } from "react";
import { interfaithHref, type InterfaithUnitSummary } from "../lib/interfaith";
import { RouteLink } from "./route-navigation";

export function InterfaithStakeSection({ stakeName, units, error, onNavigate }: {
  stakeName: string;
  units: InterfaithUnitSummary[];
  error: string | null;
  onNavigate: (unitId: string) => void;
}) {
  const id = useId();

  return <section className="panel interfaith-card" aria-labelledby={id}>
    <div className="interfaith-card-heading">
      <h2 id={id}>{stakeName} Interfaith</h2>
    </div>
    {error ? <p className="notice error" role="alert">{error}</p> : units.length ? <ul className="interfaith-unit-list">
      {units.map((unit) => <li key={unit.id}>
        <RouteLink id={`unit-browse-${unit.id}`} href={interfaithHref(unit)}
          className="unit-card interfaith-unit-link" onNavigate={() => onNavigate(unit.id)}>
          <Handshake size={19} aria-hidden /><strong>{unit.name}</strong><ChevronRight size={18} aria-hidden />
        </RouteLink>
      </li>)}
    </ul> : <p className="muted">No interfaith units yet.</p>}
  </section>;
}
