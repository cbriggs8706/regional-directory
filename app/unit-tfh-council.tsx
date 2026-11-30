"use client";

import { useState, type FormEvent } from "react";
import { Pencil, Plus } from "lucide-react";
import type { Unit } from "../lib/directory";
import { tfhCouncilLabel, tfhCouncilSchedule, tfhCouncilScheduleMaxLength } from "../lib/tfh-council-schedule";
import { saveTfhCouncilSchedule } from "./actions";
import { Modal } from "./modal";

export function UnitTfhCouncil({ unit, readOnly }: { unit: Unit; readOnly: boolean }) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const schedule = tfhCouncilSchedule(unit);
  const EditIcon = schedule ? Pencil : Plus;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const value = String(new FormData(event.currentTarget).get("schedule") ?? "").trim();
    if (value === (schedule ?? "")) {
      setEditing(false);
      return;
    }

    setBusy(true);
    setError("");
    try {
      const result = await saveTfhCouncilSchedule(unit.id, value);
      if (result.error) setError(result.error);
      else setEditing(false);
    } catch {
      setError("Could not save the schedule. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="panel unit-tfh-council" aria-labelledby="unit-tfh-council-heading">
    <div className="unit-tfh-council-heading">
      <h2 id="unit-tfh-council-heading">{tfhCouncilLabel}</h2>
      {!readOnly && <button type="button" className="button" onClick={() => {
        setError("");
        setEditing(true);
      }}><EditIcon size={16} aria-hidden />{schedule ? "Edit schedule" : "Add schedule"}</button>}
    </div>
    {schedule ? <p>{schedule}</p> : <p className="muted">No typical schedule recorded.</p>}
    {editing && <Modal title={tfhCouncilLabel} close={() => { if (!busy) setEditing(false); }}>
      <form className="modal-body stack" onSubmit={submit}>
        <label>Typical schedule
          <input name="schedule" defaultValue={schedule ?? ""} maxLength={tfhCouncilScheduleMaxLength}
            aria-describedby="tfh-council-schedule-examples" disabled={busy} />
          <span className="field-help" id="tfh-council-schedule-examples">
            For example, “First Sunday of each month at 12:30 PM” or “Once a quarter, typically at 9 AM.”
          </span>
        </label>
        {error && <p className="notice error" role="alert">{error}</p>}
        <div className="form-actions">
          <button type="button" className="button" disabled={busy} onClick={() => setEditing(false)}>Cancel</button>
          <button type="submit" className="button primary" disabled={busy}>{busy ? "Saving…" : "Save schedule"}</button>
        </div>
      </form>
    </Modal>}
  </section>;
}
