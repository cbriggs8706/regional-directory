"use client";

import { useState } from "react";
import { CircleCheck, Pencil, Plus, Square } from "lucide-react";
import type { Unit } from "../lib/directory";
import type { UnitCallingData } from "../lib/unit-callings";
import { ContactDetailsEditor, type ContactDetails } from "./contact-details-editor";
import type { EditorState } from "./editor";
import { vacantCallingEditor } from "./unit-callings";

export function UnitCallingChecklist({ unit, callings, edit, readOnly }: {
  unit: Unit; callings: UnitCallingData; edit: (state: EditorState) => void; readOnly: boolean;
}) {
  const [editing, setEditing] = useState<ContactDetails | null>(null);
  const vacancies = callings.groups.flatMap((group) => group.cards.flatMap((card) =>
    card.kind === "vacancy" ? [{ group, card }] : []));
  const missingDetails = new Map<string, { person: ContactDetails; roles: Set<string>; missing: string }>();
  for (const group of callings.groups) {
    for (const card of group.cards) {
      if (card.kind !== "holder" || card.position.retired_on) continue;
      const person = callings.contacts.get(card.assignment.contact_id);
      if (!person) continue;
      const missing = [!person.phone?.trim() && "phone number", !person.email?.trim() && "email"].filter(Boolean).join(" and ");
      if (!missing) continue;
      const entry = missingDetails.get(person.id) ?? { person, roles: new Set<string>(), missing };
      entry.roles.add(card.calling.name);
      missingDetails.set(person.id, entry);
    }
  }
  const people = [...missingDetails.values()].sort((a, b) => a.person.name.localeCompare(b.person.name));
  const hasCurrentHolders = callings.groups.some(({ cards }) =>
    cards.some((card) => card.kind === "holder" && !card.position.retired_on));

  return <section className="panel unit-calling-checklist" aria-labelledby="unit-calling-checklist-heading">
    <h2 id="unit-calling-checklist-heading">Calling Checklist</h2>
    {vacancies.length > 0 && <div>
      <h3>Unfilled callings ({vacancies.length})</h3>
      <ul className="management-list unit-checklist-items">
        {vacancies.map(({ group, card }) => <li key={`${group.key}-${card.key}`}>
          <Square size={17} aria-hidden />
          <div><strong>{card.name}</strong><small>{group.name}</small></div>
          {!readOnly && <button type="button" className="button" aria-label={`Assign ${card.name} in ${group.name}`}
            onClick={() => edit(vacantCallingEditor(unit, card))}><Plus size={16} aria-hidden />Assign</button>}
        </li>)}
      </ul>
    </div>}
    {people.length > 0 && <div>
      <h3>Missing contact information ({people.length})</h3>
      <ul className="management-list unit-checklist-items">
        {people.map(({ person, roles, missing }) => <li key={person.id}>
          <Square size={17} aria-hidden />
          <div><strong>{person.name}</strong><small>{[...roles].join(", ")} · Missing {missing}</small></div>
          {!readOnly && <button type="button" className="button" aria-label={`Add ${missing} for ${person.name}`}
            onClick={() => setEditing(person)}><Pencil size={15} aria-hidden />Add info</button>}
        </li>)}
      </ul>
    </div>}
    {!vacancies.length && !people.length && <p className="unit-checklist-complete muted" role="status">
      <CircleCheck size={18} aria-hidden />{hasCurrentHolders
        ? "All callings are filled and current holders have a phone number and email." : "No callings are set up for this unit."}
    </p>}
    {editing && <ContactDetailsEditor person={editing} missingOnly close={() => setEditing(null)} done={() => setEditing(null)} />}
  </section>;
}
