"use client";

import { Link2, Mail, Phone, Tags, X } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { abbreviatedUnitName, unitNameWithType, type Unit } from "../lib/directory";
import {
  interfaithDays, interfaithHref, interfaithPhotoUrl, type InterfaithCalling, type InterfaithContact, type InterfaithDetails,
  type InterfaithFocusPerson, type InterfaithLink, type InterfaithMeeting, type InterfaithUnit,
} from "../lib/interfaith";
import { formatVisitTime } from "../lib/visits";
import { AddMenu } from "./add-menu";
import { BuildingPageHeader } from "./building-page-header";
import { addInterfaithPerson, changeInterfaith } from "./interfaith-actions";
import {
  InterfaithAddButton, InterfaithContactFields, InterfaithEditButton, InterfaithEditor, InterfaithUnitEditor,
} from "./interfaith-editor";
import { PageSectionTabs, usePageSection } from "./page-section-tabs";
import { RouteLink } from "./route-navigation";
import { PageSectionHeading } from "./unit-section-heading";

const sections = ["overview", "callings", "focus"] as const;
const labels = { overview: "Overview", callings: "Callings", focus: "Focus People" };

type Editor =
  | { kind: "unit" }
  | { kind: "link"; row?: InterfaithLink }
  | { kind: "meeting"; row?: InterfaithMeeting }
  | { kind: "calling"; row?: InterfaithCalling }
  | { kind: "contact"; row: InterfaithContact }
  | { kind: "assign"; calling: InterfaithCalling }
  | { kind: "focus"; row?: InterfaithFocusPerson }
  | { kind: "unassign"; id: string; name: string };

function SectionCard({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  const id = useId();
  return <section className="panel interfaith-card" aria-labelledby={id}>
    <div className="interfaith-card-heading"><h3 id={id}>{title}</h3>{action}</div>
    {children}
  </section>;
}

function ContactDetails({ contact }: { contact: InterfaithContact }) {
  return <div className="interfaith-person-details">
    <strong>{contact.name}</strong>
    {contact.phone && <a href={`tel:${contact.phone}`}><Phone size={15} aria-hidden />{contact.phone}</a>}
    {contact.email && <a href={`mailto:${contact.email}`}><Mail size={15} aria-hidden />{contact.email}</a>}
    {!contact.phone && !contact.email && <small className="muted">No contact details</small>}
  </div>;
}

function PersonFields({ contacts }: { contacts: InterfaithContact[] }) {
  const [existing, setExisting] = useState(false);
  return <>
    {contacts.length > 0 && <div className="assignment-person-modes" role="group" aria-label="Choose a contact">
      <button type="button" className="button" aria-pressed={!existing} onClick={() => setExisting(false)}>New contact</button>
      <button type="button" className="button" aria-pressed={existing} onClick={() => setExisting(true)}>Existing contact</button>
    </div>}
    {existing ? <label>Interfaith contact<select name="contact_id" defaultValue="" required>
      <option value="" disabled>Select a contact</option>
      {contacts.map((contact) => <option key={contact.id} value={contact.id}>
        {contact.name}{contact.email ? ` · ${contact.email}` : contact.phone ? ` · ${contact.phone}` : ""}
      </option>)}
    </select></label> : <InterfaithContactFields />}
  </>;
}

function DetailEditor({ editor, unit, details, close }: {
  editor: Editor; unit: InterfaithUnit; details: InterfaithDetails; close: () => void;
}) {
  function change(resource: Parameters<typeof changeInterfaith>[0]["resource"], rowId?: string, operation: "save" | "delete" = "save") {
    return changeInterfaith.bind(null, { resource, unitId: unit.id, rowId }, operation);
  }

  switch (editor.kind) {
    case "unit":
      return <InterfaithUnitEditor stakeId={unit.stake_id} unit={unit} close={close} />;
    case "link": {
      const { row } = editor;
      return <InterfaithEditor title={row ? "Edit link" : "Add link"} close={close}
        save={change("interfaith_links", row?.id)} remove={row && change("interfaith_links", row.id, "delete")}
        removeDescription="Remove this link?">
        <label>Link label<input name="label" maxLength={120} defaultValue={row?.label} required /></label>
        <label>URL<input name="url" type="url" maxLength={2048} placeholder="https://" defaultValue={row?.url} required /></label>
      </InterfaithEditor>;
    }
    case "meeting": {
      const { row } = editor;
      return <InterfaithEditor title={row ? "Edit meeting" : "Add meeting"} close={close}
        save={change("interfaith_meetings", row?.id)} remove={row && change("interfaith_meetings", row.id, "delete")}
        removeDescription="Remove this meeting?">
        <label>Meeting name<input name="name" maxLength={150} defaultValue={row?.name} required /></label>
        <label>Day of week<select name="day_of_week" defaultValue={row?.day_of_week ?? ""}>
          <option value="">Day varies</option>
          {interfaithDays.map((day, index) => <option key={day} value={index}>{day}</option>)}
        </select></label>
        <label>Start time<input name="start_time" type="time" defaultValue={row?.start_time.slice(0, 5)} required /></label>
        <label>Notes<textarea name="notes" maxLength={5000} rows={3} defaultValue={row?.notes ?? ""} /></label>
      </InterfaithEditor>;
    }
    case "calling": {
      const { row } = editor;
      const groups = [...new Set(details.callings.flatMap(({ group_name }) => group_name ? [group_name] : []))];
      return <InterfaithEditor title={row ? "Edit calling" : "Add calling"} close={close}
        save={change("interfaith_callings", row?.id)} remove={row && change("interfaith_callings", row.id, "delete")}
        removeDescription="Remove this calling and all its assignments?">
        <label>Calling name<input name="name" maxLength={150} defaultValue={row?.name} required /></label>
        <label>Group <span className="optional">(optional)</span>
          <input name="group_name" list="interfaith-calling-groups" maxLength={150} defaultValue={row?.group_name ?? ""} />
        </label>
        <datalist id="interfaith-calling-groups">{groups.map((group) => <option key={group} value={group} />)}</datalist>
      </InterfaithEditor>;
    }
    case "contact":
      return <InterfaithEditor title="Edit contact" close={close} save={change("interfaith_contacts", editor.row.id)}
        remove={change("interfaith_contacts", editor.row.id, "delete")}
        removeDescription={`Remove ${editor.row.name} from this interfaith unit and all its callings and Focus People?`}>
        <InterfaithContactFields contact={editor.row} />
      </InterfaithEditor>;
    case "assign": {
      const assigned = new Set(details.assignments.filter(({ calling_id }) => calling_id === editor.calling.id)
        .map(({ contact_id }) => contact_id));
      return <InterfaithEditor title={`Assign ${editor.calling.name}`} close={close}
        save={addInterfaithPerson.bind(null, unit.id, editor.calling.id)}>
        <PersonFields contacts={details.contacts.filter(({ id }) => !assigned.has(id))} />
      </InterfaithEditor>;
    }
    case "focus": {
      const { row } = editor;
      const focused = new Set(details.focusPeople.map(({ contact_id }) => contact_id));
      return <InterfaithEditor title={row ? "Edit focus notes" : "Add focus person"} close={close}
        save={row ? change("interfaith_focus_people", row.id) : addInterfaithPerson.bind(null, unit.id, null)}
        remove={row && change("interfaith_focus_people", row.id, "delete")}
        removeDescription="Remove this person from Focus People?">
        {!row && <PersonFields contacts={details.contacts.filter(({ id }) => !focused.has(id))} />}
        <label>Focus notes<textarea name="notes" maxLength={5000} rows={4} defaultValue={row?.notes ?? ""} /></label>
      </InterfaithEditor>;
    }
    case "unassign":
      return <InterfaithEditor title="Remove calling assignment" close={close}
        remove={change("interfaith_assignments", editor.id, "delete")}
        removeDescription={`Remove ${editor.name} from this calling?`} />;
  }
}

export type InterfaithPageData = {
  unit: InterfaithUnit;
  lineage: Unit[];
  details: InterfaithDetails | null;
  error: string | null;
};

export function InterfaithPageContent({ unit, lineage, details, error, preview, addHost }: InterfaithPageData & {
  preview: boolean;
  addHost: HTMLElement | null;
}) {
  const [editor, setEditor] = useState<Editor | null>(null);
  const sectionNavigation = usePageSection(interfaithHref(unit), sections, "overview");
  const { section } = sectionNavigation;
  const contacts = new Map(details?.contacts.map((contact) => [contact.id, contact]));
  const assignments = new Map<string, InterfaithDetails["assignments"]>();
  for (const assignment of details?.assignments ?? []) {
    const holders = assignments.get(assignment.calling_id) ?? [];
    holders.push(assignment);
    assignments.set(assignment.calling_id, holders);
  }
  const callingGroups = new Map<string | null, InterfaithCalling[]>();
  for (const calling of details?.callings ?? []) {
    const group = callingGroups.get(calling.group_name) ?? [];
    group.push(calling);
    callingGroups.set(calling.group_name, group);
  }
  const focusByContact = new Map(details?.focusPeople.map((person) => [person.contact_id, person]));

  function add(label: string, target: Editor) {
    return !preview && <InterfaithAddButton label={label} onClick={() => setEditor(target)} />;
  }
  function edit(label: string, target: Editor) {
    return !preview && <InterfaithEditButton label={label} onClick={() => setEditor(target)} />;
  }

  return <div className="unit-page">
    <nav className="unit-ancestry" aria-label="Unit breadcrumb"><ol>
      {lineage.map((ancestor, index) => {
        const isStake = ancestor.kind === "stake";
        return <li key={ancestor.id}>
          {index > 0 && <span aria-hidden="true">/</span>}
          <RouteLink href={`/units/${ancestor.id}${isStake ? "?section=interfaith" : ""}`} title={unitNameWithType(ancestor)}>
            {isStake ? unitNameWithType(ancestor) : abbreviatedUnitName(ancestor)}
          </RouteLink>
        </li>;
      })}
      <li aria-current="page"><span aria-hidden="true">/</span>{unit.name}</li>
    </ol></nav>
    <BuildingPageHeader name={unit.name} recordLabel="Unit" website={unit.website_url}
      socialLinks={unit.facebook_urls.map((url) => ({ channel: "facebook", url }))}
      buildingAddress={unit.address} photoUrl={interfaithPhotoUrl(unit)}
      facts={<span className="chips"><span className="chip">Interfaith unit</span></span>}
      edit={preview || !details ? undefined : () => setEditor({ kind: "unit" })} />
    <PageSectionTabs label="Interfaith unit sections" sections={sections} labels={labels} {...sectionNavigation} />
    {error && <p className="notice error" role="alert">{error}</p>}
    {details && <section className="unit-tab-section" aria-labelledby="interfaith-section-heading">
      <PageSectionHeading id="interfaith-section-heading" title={labels[section]} name={unit.name} />
      {section === "overview" && <>
        {unit.notes && <SectionCard title="Notes"><p className="unit-notes">{unit.notes}</p></SectionCard>}
        <SectionCard title="Links" action={add("Add link", { kind: "link" })}>
          {details.links.length ? <ul className="interfaith-records">{details.links.map((link) => <li key={link.id}>
            <a className="interfaith-link" href={link.url} target="_blank" rel="noopener noreferrer">
              <Link2 size={17} aria-hidden />{link.label}
            </a>
            {edit(`Edit ${link.label}`, { kind: "link", row: link })}
          </li>)}</ul> : <p className="muted">No links yet.</p>}
        </SectionCard>
        <SectionCard title="Meeting times" action={add("Add meeting", { kind: "meeting" })}>
          {details.meetings.length ? <ul className="interfaith-records">{details.meetings.map((meeting) => {
            const [hour, minute] = meeting.start_time.split(":").map(Number);
            return <li key={meeting.id}>
              <div><strong>{meeting.name}</strong>
                <p>{meeting.day_of_week === null ? "" : `${interfaithDays[meeting.day_of_week]} · `}
                  {formatVisitTime(hour * 60 + minute)}</p>
                {meeting.notes && <p className="muted unit-notes">{meeting.notes}</p>}
              </div>
              {edit(`Edit ${meeting.name}`, { kind: "meeting", row: meeting })}
            </li>;
          })}</ul> : <p className="muted">No meeting times yet.</p>}
        </SectionCard>
      </>}
      {section === "callings" && <>
        {!details.callings.length && <p className="panel interfaith-card muted">No callings yet.</p>}
        {[...callingGroups].map(([group, callings]) => <SectionCard key={group} title={group ?? "Ungrouped callings"}>
          <div className="interfaith-callings">
            {callings.map((calling) => {
              const holders = (assignments.get(calling.id) ?? []).flatMap((assignment) => {
                const contact = contacts.get(assignment.contact_id);
                return contact ? [{ assignment, contact }] : [];
              }).sort((a, b) => a.contact.name.localeCompare(b.contact.name));
              return <article key={calling.id} className="interfaith-calling">
                <div className="interfaith-card-heading"><h4>{calling.name}</h4>
                  {edit(`Edit ${calling.name}`, { kind: "calling", row: calling })}
                </div>
                {holders.length ? <ul className="interfaith-records">{holders.map(({ assignment, contact }) => <li key={assignment.id}>
                  <ContactDetails contact={contact} />
                  <div className="interfaith-row-actions">
                    {edit(`Edit ${contact.name}`, { kind: "contact", row: contact })}
                    {!preview && <button type="button" className="icon-button" onClick={() =>
                      setEditor({ kind: "unassign", id: assignment.id, name: contact.name })}
                      aria-label={`Remove ${contact.name} from ${calling.name}`} title="Remove calling assignment"><X size={17} aria-hidden /></button>}
                  </div>
                </li>)}</ul> : <p className="muted interfaith-vacancy">Vacant</p>}
                {add(holders.length ? "Add another holder" : "Add holder", { kind: "assign", calling })}
              </article>;
            })}
          </div>
        </SectionCard>)}
      </>}
      {section === "focus" && <SectionCard title="People" action={add("Add focus person", { kind: "focus" })}>
        {details.focusPeople.length ? <ul className="interfaith-records">{details.contacts.map((contact) => {
          const row = focusByContact.get(contact.id);
          if (!row) return null;
          return <li key={row.id}>
            <div><ContactDetails contact={contact} />
              {row.notes && <p className="muted unit-notes">{row.notes}</p>}
            </div>
            {!preview && <div className="interfaith-row-actions">
              {edit(`Edit contact for ${contact.name}`, { kind: "contact", row: contact })}
              <button type="button" className="button" onClick={() => setEditor({ kind: "focus", row })}>Focus notes</button>
            </div>}
          </li>;
        })}</ul> : <p className="muted">No focus people yet.</p>}
      </SectionCard>}
      {section === "focus" && details.contacts.length > 0 && <details className="panel interfaith-card">
        <summary>All interfaith contacts ({details.contacts.length})</summary>
        <ul className="interfaith-records">{details.contacts.map((contact) => <li key={contact.id}>
          <ContactDetails contact={contact} />
          {edit(`Edit ${contact.name}`, { kind: "contact", row: contact })}
        </li>)}</ul>
      </details>}
    </section>}
    {!preview && details && <AddMenu host={addHost} label="Add to interfaith unit" actions={[
      { label: "Add calling", Icon: Tags, run: () => {
        sectionNavigation.showSection("callings");
        setEditor({ kind: "calling" });
      } },
    ]} />}
    {editor && details && <DetailEditor editor={editor} unit={unit} details={details} close={() => setEditor(null)} />}
  </div>;
}
