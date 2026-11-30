"use client";

import { useState } from "react";
import { RouteLink } from "./route-navigation";
import { ChevronDown, Pencil, Plus, UserRound } from "lucide-react";
import {
  type Assignment, type Building, type CallingType, type Position, type Unit,
} from "../lib/directory";
import { AssignmentBuildings } from "./assignment-buildings";
import { Modal, type EditorState } from "./editor";
import { EmailAllButton } from "./email-all-button";
import type { CallingVacancy, UnitCallingData } from "../lib/unit-callings";
import { UnitSectionHeading } from "./unit-section-heading";
import { PersonCard } from "./person-card";

const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });

export function UnitCallings({ unit, callings, buildings: unitBuildings, edit, title, admin }: {
  unit: Unit; callings: UnitCallingData; buildings: Building[]; edit: (state: EditorState) => void; title: string; admin: boolean;
}) {
  const readOnly = unit.kind === "region" && !admin;
  const [managing, setManaging] = useState<string | null>(null);
  const { groups, contacts, holderName } = callings;
  const buildings = new Map(unitBuildings.map((building) => [building.id, building]));

  function holderCard(assignment: Assignment, calling: CallingType, position: Position, canAddAnother = false) {
    const name = holderName(assignment);
    const callingName = assignment.released_on ? assignment.calling_name : calling.name;
    return <PersonCard className="panel unit-holder-card" key={assignment.id} person={contacts.get(assignment.contact_id)} canEdit={!readOnly}>
      <span className="unit-holder-icon"><UserRound size={19} aria-hidden /></span>
      <div className="unit-holder-info">
        <strong>{name}</strong>
        <span className="unit-holder-calling">{callingName}</span>
        {assignment.sustained_on && <small>Sustained {dateFormat.format(new Date(assignment.sustained_on))}</small>}
        {assignment.released_on && <small>Released {dateFormat.format(new Date(assignment.released_on))}</small>}
        {assignment.assignment_labels.length > 0 && <div className="chips">
          {assignment.assignment_labels.map((label) => <span className="chip" key={label}>{label}</span>)}
        </div>}
        <AssignmentBuildings assignment={assignment} buildings={buildings} />
        {!readOnly && canAddAnother && <button type="button" className="text-button" aria-label={`Add another holder for ${calling.name}`}
          onClick={() => addHolder(calling, position)}><Plus size={16} aria-hidden />Add another holder</button>}
      </div>
      {!readOnly && <button className="icon-button" aria-label={`Edit ${callingName} assignment for ${name}`}
        title={assignment.released_on ? "Edit assignment" : "Edit or release"}
        onClick={() => edit({ resource: "assignments", position, row: assignment })}>
        <Pencil size={16} aria-hidden />
      </button>}
    </PersonCard>;
  }

  function addHolder(calling: CallingType, position?: Position) {
    edit(position ? { resource: "assignments", position } : { resource: "assignments", unit, callingType: calling });
  }

  return <section className="unit-tab-section" aria-labelledby="unit-callings-heading">
    <UnitSectionHeading id="unit-callings-heading" title={title} unit={unit} />
    {groups.length === 0 ? <div className="panel empty"><h3>No callings yet</h3>
      {admin && <RouteLink href="/?tab=callings">Manage organizations and callings</RouteLink>}
    </div> : <div className="calling-list unit-callings-list">
      {groups.map(({ key, name, organization, roles, cards }) => {
        const emails = roles.flatMap(({ current }) => current.map(({ contact_id }) => contacts.get(contact_id)?.email));
        const past = roles.flatMap(({ calling, position, holders }) => position
          ? holders.filter((assignment) => assignment.released_on).map((assignment) => ({ calling, position, assignment })) : [])
          .sort((a, b) => (b.assignment.released_on ?? "").localeCompare(a.assignment.released_on ?? ""));

        function openEditor(state: EditorState) {
          setManaging(null);
          edit(state);
        }

        return <section className="unit-calling" key={key} aria-labelledby={`unit-organization-${key}`}>
          <div className="unit-calling-heading">
            <h3 id={`unit-organization-${key}`}>{name}</h3>
            <div className="toolbar">
              <EmailAllButton group={name} emails={emails} />
              {!readOnly && <button type="button" className="icon-button" aria-label={`Edit ${name}`} title={`Edit ${name}`}
                onClick={() => setManaging(key)}><Pencil size={16} aria-hidden /></button>}
            </div>
          </div>
          {cards.length ? <ul className="unit-holder-grid" aria-label={`${name} calling holders and vacancies`}>
            {cards.map((card) => {
              if (card.kind === "holder") {
                return holderCard(card.assignment, card.calling, card.position, card.canAddAnother);
              }
              return <li key={card.key} className="panel unit-holder-vacant">
                {card.kind === "retired" || readOnly
                  ? <div className="unit-vacancy-content"><strong>{card.name}</strong><small>{card.kind === "retired" ? "Retired" : "Vacant"}</small></div>
                  : <button type="button" className="unit-vacancy-content unit-vacancy-add" aria-label={`Add holder for ${card.name}`}
                    onClick={() => edit(vacantCallingEditor(unit, card))}>
                    <span className="unit-holder-icon"><Plus size={19} aria-hidden /></span>
                    <strong>{card.name}</strong>
                  </button>}
              </li>;
            })}
          </ul>
            : <p className="muted">No callings yet.</p>}
          {past.length > 0 && <details className="unit-calling-details">
            <summary className="text-button"><ChevronDown size={16} aria-hidden />Past holders ({past.length})</summary>
            <ul className="unit-holder-grid" aria-label="Past holders">
              {past.map(({ assignment, calling, position }) => holderCard(assignment, calling, position))}
            </ul>
          </details>}
          {managing === key && <Modal title={`Edit ${name}`} close={() => setManaging(null)}>
            <div className="modal-body stack">
              <div className="toolbar">
                <button type="button" className="button" onClick={() => openEditor({
                  resource: "organizations", row: organization, defaults: { name, level: unit.level },
                })}>{organization ? "Edit organization" : "Set up organization"}</button>
                {organization && <button type="button" className="button"
                  onClick={() => openEditor({ resource: "calling_types", organization })}>Add calling</button>}
              </div>
              {roles.length > 0 && <ul className="management-list unit-calling-roles">
                {roles.map(({ calling, position, legacyCounselor }) => {
                  if (legacyCounselor && !position) return null;
                  const addPast = Boolean(position?.retired_on);
                  return <li key={calling.id}>
                    <div><strong>{calling.name}</strong>
                      {position?.retired_on && <small>Retired {dateFormat.format(new Date(position.retired_on))}</small>}
                    </div>
                    {!legacyCounselor && <button type="button" className="button" aria-label={`${addPast ? "Add past holder" : "Add holder"} for ${calling.name}`}
                      onClick={() => openEditor(position ? { resource: "assignments", position } : { resource: "assignments", unit, callingType: calling })}>
                      {addPast ? "Add past holder" : "Add holder"}
                    </button>}
                    {position && <button type="button" className="icon-button" aria-label={`Edit calling settings for ${calling.name}`}
                      title="Edit calling settings" onClick={() => openEditor({ resource: "positions", row: position })}>
                      <Pencil size={16} aria-hidden />
                    </button>}
                  </li>;
                })}
              </ul>}
            </div>
          </Modal>}
        </section>;
      })}
    </div>}
  </section>;
}

export function vacantCallingEditor(unit: Unit, vacancy: CallingVacancy): EditorState {
  if (vacancy.standardRole) return { resource: "assignments", unit, standardRole: vacancy.standardRole };
  if (vacancy.position) return { resource: "assignments", position: vacancy.position };
  return { resource: "assignments", unit, callingType: vacancy.calling };
}
