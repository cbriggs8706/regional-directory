"use client";

import { useState, type FormEvent } from "react";
import type { Contact } from "../lib/directory";
import { saveContactDetails } from "./actions";
import { Modal } from "./modal";

export type ContactDetails = Pick<Contact, "id" | "name" | "phone" | "email">;

export function ContactDetailsEditor({ person, missingOnly, close, done }: {
  person: ContactDetails; missingOnly?: boolean; close: () => void; done: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (busy) return;

    const fields = new FormData(event.currentTarget);
    const changes: Partial<Pick<ContactDetails, "phone" | "email">> = {};
    for (const key of ["phone", "email"] as const) {
      if (!fields.has(key)) continue;
      const value = String(fields.get(key)).trim() || null;
      if (value !== (person[key]?.trim() || null)) changes[key] = value;
    }
    if (!Object.keys(changes).length) {
      close();
      return;
    }

    setBusy(true);
    setError("");
    try {
      const result = await saveContactDetails(person.id, changes);
      if (result.error) setError(result.error);
      else done();
    } catch {
      setError("The request could not be completed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return <Modal title={person.name} close={() => { if (!busy) close(); }} className="contact-menu">
    <form className="modal-body stack" onSubmit={submit}>
      <fieldset disabled={busy}>
        {(!missingOnly || !person.phone?.trim()) && <label>Phone number
          <input name="phone" type="tel" autoComplete="tel" defaultValue={person.phone?.trim() ?? ""} maxLength={50} />
        </label>}
        {(!missingOnly || !person.email?.trim()) && <label>Email address
          <input name="email" type="email" autoComplete="email" defaultValue={person.email?.trim() ?? ""} maxLength={254} />
        </label>}
      </fieldset>
      {error && <p className="notice error" role="alert">{error}</p>}
      <div className="form-actions">
        <button type="button" className="button" disabled={busy} onClick={close}>Cancel</button>
        <button type="submit" className="button primary" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
      </div>
    </form>
  </Modal>;
}
