"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import type { Conference } from "../lib/directory";
import { eventTimeLabel } from "../lib/event-times";
import { getViewer } from "../lib/supabase";
import { formatVisitTime, offsetDate, visitLabels, type UnitDateEvent, type VisitEvent, type VisitKind } from "../lib/visits";

const uuid = z.uuid();
const date = z.iso.date();
const accessError = "You need approved directory access.";
const visitNotes = z.string().trim().max(4000).nullable().optional();

function conferenceDetails(conference: Conference, day: string) {
  return eventTimeLabel(
    day === conference.begins_on ? conference.start_minute : null,
    day === conference.ends_on ? conference.end_minute : null,
  ) ?? "All day";
}

export async function loadUnitDateEvents(unitIds: string[], day: string): Promise<{ events: UnitDateEvent[]; error: string | null }> {
  const viewer = await getViewer();
  if (!viewer?.role) return { events: [], error: accessError };
  if (!z.array(uuid).min(1).max(4).safeParse(unitIds).success || !date.safeParse(day).success || day < "0001-01-01") {
    return { events: [], error: "Choose a valid date." };
  }

  const visitQuery = viewer.client.from("visit_events").select("id,unit_id,kind,event_date,start_minute,end_minute")
    .in("unit_id", unitIds)
    .order("event_date").order("start_minute").order("id");
  if (day === "0001-01-01") visitQuery.eq("event_date", day);
  else visitQuery.or(`event_date.eq.${day},and(event_date.eq.${offsetDate(day, -1)},end_minute.gt.1440)`);

  const [stakes, wards, visits] = await Promise.all([
    viewer.client.from("stake_conferences").select("*")
      .in("stake_id", unitIds).lte("begins_on", day).gte("ends_on", day).order("id"),
    viewer.client.from("ward_conferences").select("*")
      .in("unit_id", unitIds).lte("begins_on", day).gte("ends_on", day).order("id"),
    visitQuery,
  ]);
  return {
    events: [
      ...(stakes.data ?? []).map((row) => ({ id: row.id, unitId: row.stake_id, title: "Stake Conference", details: conferenceDetails(row, day) })),
      ...(wards.data ?? []).map((row) => ({ id: row.id, unitId: row.unit_id, title: "Conference", details: conferenceDetails(row, day) })),
      ...(visits.data ?? []).map((row) => ({
        id: row.id,
        unitId: row.unit_id,
        title: visitLabels[row.kind as VisitEvent["kind"]],
        details: row.event_date === day
          ? `${formatVisitTime(row.start_minute)} – ${formatVisitTime(row.end_minute)}${row.end_minute >= 1440 ? " next day" : ""}`
          : `Ends at ${formatVisitTime(row.end_minute)} · Started the previous day`,
      })),
    ],
    error: stakes.error || wards.error || visits.error ? "Some existing events could not be loaded." : null,
  };
}

const visitSchema = z.object({
  id: uuid.nullable(),
  unit_id: uuid.nullable(),
  kind: z.enum(Object.keys(visitLabels) as VisitKind[]),
  title: z.string().trim().min(1).max(150).nullable().optional(),
  notes: visitNotes,
  event_date: date,
  start_minute: z.number().int().min(0).max(1439),
  end_minute: z.number().int(),
}).refine((event) => event.end_minute > event.start_minute && event.end_minute <= event.start_minute + 1440)
  .refine((event) => event.kind === "drive" ? event.unit_id === null : event.unit_id !== null && !event.title);

export async function saveVisit(values: unknown) {
  const viewer = await getViewer({ write: true });
  if (!viewer?.role) return { error: accessError };
  const parsed = visitSchema.safeParse(values);
  if (!parsed.success) return { error: "Choose a date and an end time after the start time." };
  const { id, unit_id, kind, ...schedule } = parsed.data;
  const table = viewer.client.from("visit_events");
  const query = id
    ? table.update(schedule).eq("id", id).eq("owner_id", viewer.user.id)
    : table.insert({ ...schedule, unit_id, kind });
  const { data, error } = await query.select("unit_id").single();
  if (error?.code === "23505") return { error: "This type of visit is already on your calendar for that unit and date." };
  if (data?.unit_id) revalidatePath(`/units/${data.unit_id}`);
  return { error: error ? "Could not save this visit." : null };
}

export async function deleteVisit(id: string) {
  const viewer = await getViewer({ write: true });
  if (!viewer?.role) return { error: accessError };
  if (!uuid.safeParse(id).success) return { error: "Could not find this visit." };
  const { data, error } = await viewer.client.from("visit_events").delete().eq("id", id)
    .eq("owner_id", viewer.user.id).select("unit_id").single();
  if (data?.unit_id) revalidatePath(`/units/${data.unit_id}`);
  return { error: error ? "Could not remove this visit." : null };
}
