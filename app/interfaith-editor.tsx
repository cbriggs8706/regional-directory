"use client";

import { Pencil, Plus } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { Modal } from "./modal";
import { changeInterfaith, saveInterfaithUnit } from "./interfaith-actions";
import { FacebookUrlFields } from "./editor";
import { BuildingPhotoField, prepareBuildingPhoto } from "./building-fields";
import { interfaithPhotoUrl } from "../lib/interfaith";
import type { InterfaithContact, InterfaithUnit } from "../lib/interfaith";

type Submit = (form: FormData) => Promise<{ error?: string }>;

export function InterfaithEditor({ title, close, save, children, remove, removeDescription }: {
  title: string; close: () => void; save?: Submit; children?: ReactNode; remove?: Submit; removeDescription?: string;
}) {
  const [confirming, setConfirming] = useState(!save);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const inFlight = useRef(false);

  async function submit(form: FormData) {
    const action = confirming ? remove : save;
    if (!action || inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setError("");
    try {
      const result = await action(form);
      if (result.error) setError(result.error);
      else close();
    } catch {
      setError("Could not save the change. Try again.");
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  return <Modal title={title} close={() => { if (!inFlight.current) close(); }}>
    <form className="modal-body stack interfaith-editor" onSubmit={(event) => {
      event.preventDefault();
      void submit(new FormData(event.currentTarget));
    }}>
      {confirming && <p>{removeDescription}</p>}
      {save && <fieldset hidden={confirming} disabled={confirming || pending}>{children}</fieldset>}
      {error && <p className="notice error" role="alert">{error}</p>}
      <div className="form-actions">
        {!confirming && remove && <button type="button" className="button danger push" disabled={pending}
          onClick={() => { setConfirming(true); setError(""); }}>Remove</button>}
        <button type="button" className="button" disabled={pending} onClick={() => {
          if (confirming && save) { setConfirming(false); setError(""); }
          else close();
        }}>Cancel</button>
        <button className={confirming ? "button danger" : "button primary"} disabled={pending}>
          {pending ? (confirming ? "Removing…" : "Saving…") : confirming ? "Remove" : "Save"}
        </button>
      </div>
    </form>
  </Modal>;
}

export function InterfaithUnitEditor({ stakeId, unit, close }: { stakeId: string; unit?: InterfaithUnit; close: () => void }) {
  const target = { resource: "interfaith_units" as const, stakeId, rowId: unit?.id };
  return <InterfaithEditor title={unit ? "Edit interfaith unit" : "Add interfaith unit"} close={close}
    save={async (form) => {
      const error = prepareBuildingPhoto(form);
      if (error) return { error };
      return saveInterfaithUnit(stakeId, unit?.id ?? null, form);
    }}
    remove={unit ? changeInterfaith.bind(null, target, "delete") : undefined}
    removeDescription="Remove this unit and all its meetings, links, callings, and contacts?">
    <label>Unit name<input name="name" maxLength={150} defaultValue={unit?.name} required /></label>
    <label>Building address <span className="optional">optional</span>
      <input name="address" maxLength={300} defaultValue={unit?.address ?? ""} />
    </label>
    <label>City <span className="optional">optional</span>
      <input name="city" maxLength={120} defaultValue={unit?.city ?? ""} />
    </label>
    {unit?.city && <input type="hidden" name="has_saved_city" value="yes" />}
    <label>Website URL <span className="optional">optional</span>
      <input name="website_url" type="url" autoCapitalize="none" placeholder="https://"
        maxLength={2048} defaultValue={unit?.website_url ?? ""} />
    </label>
    <FacebookUrlFields urls={unit?.facebook_urls ?? []} />
    <BuildingPhotoField photoUrl={unit ? interfaithPhotoUrl(unit) : null} />
    {unit?.photo_path && <label className="check"><input type="checkbox" name="remove_photo" />Remove current picture</label>}
    <label>Overview notes<textarea name="notes" maxLength={5000} rows={4} defaultValue={unit?.notes ?? ""} /></label>
  </InterfaithEditor>;
}

export function InterfaithContactFields({ contact }: { contact?: InterfaithContact }) {
  return <>
    <label>Full name<input name="name" required maxLength={150} defaultValue={contact?.name} /></label>
    <label>Phone<input name="phone" type="tel" maxLength={80} defaultValue={contact?.phone ?? ""} /></label>
    <label>Email<input name="email" type="email" maxLength={254} defaultValue={contact?.email ?? ""} /></label>
  </>;
}

export function InterfaithAddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return <button type="button" className="button" aria-haspopup="dialog" onClick={onClick}>
    <Plus size={17} aria-hidden />{label}
  </button>;
}

export function InterfaithEditButton({ label, onClick }: { label: string; onClick: () => void }) {
  return <button type="button" className="icon-button" aria-label={label} title={label} aria-haspopup="dialog" onClick={onClick}>
    <Pencil size={17} aria-hidden />
  </button>;
}
