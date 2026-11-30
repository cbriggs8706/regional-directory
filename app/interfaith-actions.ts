"use server";

import { revalidatePath } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import { z } from "zod";
import { buildingPhotoMaxBytes, buildingPhotoTypes } from "../lib/directory";
import { interfaithHref, interfaithMediaMigrationMessage, interfaithMigrationMessage, interfaithPhotoBucket } from "../lib/interfaith";
import { getViewer } from "../lib/supabase";

const name = z.string().trim().min(1).max(150);
const optionalText = (max: number) => z.string().trim().max(max).transform((value) => value || null);
const uuid = z.uuid();
const contactFields = {
  name,
  phone: optionalText(80),
  email: z.string().trim().max(254).pipe(z.union([z.literal(""), z.email()])).transform((value) => value || null),
};
const webUrl = z.string().trim().max(2048).pipe(z.url({ protocol: /^https?$/ }))
  .transform((value) => new URL(value).href)
  .pipe(z.string().max(2048));
const interfaithUnitFields = z.object({
  name,
  address: optionalText(300),
  city: optionalText(120).optional(),
  notes: optionalText(5000),
  website_url: z.union([z.literal("").transform(() => null), webUrl]),
  facebook_urls: z.array(webUrl).transform((urls) => [...new Set(urls)]),
});
const resources = {
  interfaith_links: z.object({
    label: z.string().trim().min(1).max(120),
    url: webUrl,
  }),
  interfaith_meetings: z.object({
    name,
    day_of_week: z.union([z.literal(""), z.string().regex(/^[0-6]$/)]).transform((value) => value === "" ? null : Number(value)),
    start_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    notes: optionalText(5000),
  }),
  interfaith_callings: z.object({ name, group_name: optionalText(150) }),
  interfaith_contacts: z.object(contactFields),
  interfaith_focus_people: z.object({ notes: optionalText(5000) }),
};
type Resource = keyof typeof resources | "interfaith_assignments" | "interfaith_units";

type Target = { resource: Resource; stakeId?: string; unitId?: string; rowId?: string };

function errorMessage(code: string) {
  if (["42P01", "PGRST205", "PGRST202", "42883"].includes(code)) return interfaithMigrationMessage;
  if (["PGRST204", "42703"].includes(code)) return interfaithMediaMigrationMessage;
  if (code === "23505") return "An entry with those details already exists.";
  if (code === "23503") return "A related record is unavailable. Reload the page and try again.";
  if (code === "42501") return "You don’t have access to make this change.";
  return "Could not save the change. Try again.";
}

function refreshInterfaithPages() {
  revalidatePath("/units/[id]/interfaith/[interfaithId]", "page");
}

export async function changeInterfaith(target: Target, operation: "save" | "delete", form: FormData) {
  const viewer = await getViewer({ write: true });
  if (!viewer?.role) return { error: "You don’t have access to make this change." };

  const { resource, stakeId, unitId, rowId } = target;
  const isUnit = resource === "interfaith_units";
  if ((!Object.hasOwn(resources, resource) && resource !== "interfaith_assignments" && !isUnit)
    || (operation !== "save" && operation !== "delete")
    || !(isUnit ? uuid.safeParse(stakeId).success : uuid.safeParse(unitId).success)
    || (rowId !== undefined && !uuid.safeParse(rowId).success)
    || (operation === "delete" && !rowId)) {
    return { error: "This Interfaith entry is invalid." };
  }

  const table = viewer.client.from(resource);
  const scope = isUnit ? { column: "stake_id", id: stakeId! } : { column: "unit_id", id: unitId! };
  if (operation === "delete") {
    const { data, error } = await table.delete().eq("id", rowId!).eq(scope.column, scope.id)
      .select(isUnit ? "id,photo_path" : "id").maybeSingle<{ id: string; photo_path?: string | null }>();
    if (error || !data) return { error: error ? errorMessage(error.code) : "This entry is unavailable." };
    if (isUnit) {
      if (data.photo_path) await viewer.client.storage.from(interfaithPhotoBucket).remove([data.photo_path]);
      revalidatePath("/");
      revalidatePath(`/units/${stakeId}`);
      revalidatePath("/interfaith-locator");
      redirect(`/units/${stakeId}?section=interfaith`, RedirectType.replace);
    }
    refreshInterfaithPages();
    if (resource === "interfaith_meetings") revalidatePath("/interfaith-locator");
    return {};
  }

  if (isUnit) return { error: "Use the interfaith unit form to save this unit." };
  if (resource === "interfaith_assignments" || (!rowId && resource === "interfaith_focus_people")) {
    return { error: "Use the person form to add someone." };
  }
  const parsed = resources[resource].safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Check the required fields and try again." };
  const query = rowId
    ? table.update(parsed.data).eq("id", rowId).eq(scope.column, scope.id)
    : table.insert({ ...parsed.data, [scope.column]: scope.id });
  const { data, error } = await query.select("id").maybeSingle();
  if (error || !data) return { error: error ? errorMessage(error.code) : "This entry is unavailable." };

  refreshInterfaithPages();
  if (resource === "interfaith_meetings") revalidatePath("/interfaith-locator");
  return {};
}

export async function saveInterfaithUnit(stakeId: string, id: string | null, form: FormData) {
  const viewer = await getViewer({ write: true });
  if (!viewer?.role) return { error: "You don’t have access to make this change." };
  if (!uuid.safeParse(stakeId).success || (id !== null && !uuid.safeParse(id).success)) {
    return { error: "This interfaith unit is invalid." };
  }
  stakeId = stakeId.toLowerCase();
  id = id?.toLowerCase() ?? null;

  const parsed = interfaithUnitFields.safeParse({
    name: form.get("name"),
    address: form.get("address"),
    city: form.get("city") || (form.has("has_saved_city") ? "" : undefined),
    notes: form.get("notes"),
    website_url: String(form.get("website_url") ?? "").trim(),
    facebook_urls: form.getAll("facebook_urls").filter((value) => typeof value !== "string" || value.trim()),
  });
  if (!parsed.success) return { error: "Check the unit name and enter complete HTTP or HTTPS links." };

  const file = form.get("photo");
  const photo = file instanceof File && (file.name || file.size) ? file : null;
  const removePhoto = form.get("remove_photo") === "on";
  if (photo && (!Object.hasOwn(buildingPhotoTypes, photo.type) || photo.size === 0 || photo.size > buildingPhotoMaxBytes)) {
    return { error: "Choose a JPEG, PNG, or WebP picture up to 4 MB." };
  }
  if (photo && removePhoto) return { error: "Choose whether to replace or remove the picture." };

  const unitId = id ?? crypto.randomUUID();
  const table = viewer.client.from("interfaith_units");
  const photos = viewer.client.storage.from(interfaithPhotoBucket);
  const changingPhoto = Boolean(photo || removePhoto);
  let previousPhoto: string | null = null;
  if (changingPhoto && id) {
    const { data, error } = await table.select("photo_path").eq("stake_id", stakeId).eq("id", id).maybeSingle();
    if (!data || error) return { error: error ? errorMessage(error.code) : "This interfaith unit is unavailable." };
    previousPhoto = data.photo_path;
  }

  let photoPath: string | null = null;
  if (photo) {
    const extension = buildingPhotoTypes[photo.type as keyof typeof buildingPhotoTypes];
    photoPath = `${stakeId}/${unitId}/${crypto.randomUUID()}.${extension}`;
    const { error } = await photos.upload(photoPath, photo, { contentType: photo.type });
    if (error) return { error: "Could not upload the building picture. Try again." };
  }

  const values = { ...parsed.data, ...(changingPhoto ? { photo_path: photoPath } : {}) };
  const update = id ? table.update(values).eq("stake_id", stakeId).eq("id", id) : null;
  if (update && changingPhoto) {
    if (previousPhoto) update.eq("photo_path", previousPhoto);
    else update.is("photo_path", null);
  }
  const { data, error } = await (update ?? table.insert({ ...values, stake_id: stakeId, id: unitId })).select("id").maybeSingle();
  if (!data || error) {
    if (photoPath) await photos.remove([photoPath]);
    if (error && ["42703", "PGRST204"].includes(error.code) && error.message.includes("city")) {
      return { error: "Apply the Interfaith City migration in Supabase to save this unit." };
    }
    return { error: error ? errorMessage(error.code) : "This interfaith unit changed while you were editing it. Reopen it and try again." };
  }
  if (previousPhoto) await photos.remove([previousPhoto]);

  const href = interfaithHref({ id: unitId, stake_id: stakeId });
  revalidatePath("/");
  revalidatePath(`/units/${stakeId}`);
  revalidatePath(href);
  revalidatePath("/interfaith-locator");
  if (!id) redirect(href);
  return {};
}

export async function addInterfaithPerson(unitId: string, callingId: string | null, form: FormData) {
  const viewer = await getViewer({ write: true });
  if (!viewer?.role) return { error: "You don’t have access to make this change." };
  const contactId = form.get("contact_id");
  const existing = contactId !== null && contactId !== "";
  const contact = existing ? null : z.object(contactFields).safeParse(Object.fromEntries(form));
  const notes = optionalText(5000).safeParse(form.get("notes") ?? "");
  if (!uuid.safeParse(unitId).success || (callingId !== null && !uuid.safeParse(callingId).success)
    || (existing && !uuid.safeParse(contactId).success) || contact?.success === false || !notes.success) {
    return { error: "Choose an existing contact or check the new contact’s details." };
  }

  const { error } = await viewer.client.rpc("add_interfaith_person", {
    target_unit: unitId,
    target_calling: callingId,
    existing_contact: existing ? contactId : null,
    person_name: contact?.data.name ?? null,
    person_phone: contact?.data.phone ?? null,
    person_email: contact?.data.email ?? null,
    focus_notes: notes.data,
  });
  if (error) return { error: errorMessage(error.code) };
  refreshInterfaithPages();
  return {};
}
