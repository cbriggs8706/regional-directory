import type { getViewer } from "./supabase";
import type { InterfaithLocatorRow } from "./interfaith-locator";
import { interfaithMigrationMessage, type InterfaithDetails, type InterfaithIndex } from "./interfaith";

type Client = NonNullable<Awaited<ReturnType<typeof getViewer>>>["client"];

export function interfaithLoadError(code: string) {
  return ["PGRST205", "42P01"].includes(code) ? interfaithMigrationMessage : "Could not load Interfaith. Reload to try again.";
}

async function loadRows<Row>(client: Client, table: string, fields: string, scope?: { column: string; id: string }) {
  const rows: Row[] = [];
  for (let start = 0; ; start += 500) {
    const query = client.from(table).select(fields);
    if (scope) query.eq(scope.column, scope.id);
    const { data, error } = await query.order("id").range(start, start + 499);
    if (error) return { rows: [], error: interfaithLoadError(error.code), code: error.code };
    rows.push(...data as unknown as Row[]);
    if (data.length < 500) return { rows, error: null };
  }
}

export async function loadInterfaithIndex(client: Client, stakeId?: string): Promise<InterfaithIndex> {
  const fields = "id,stake_id,name";
  const scope = stakeId ? { column: "stake_id", id: stakeId } : undefined;
  let result = await loadRows<InterfaithIndex["units"][number]>(client, "interfaith_units",
    stakeId ? `${fields},photo_path` : fields, scope);
  if (stakeId && result.code && ["42703", "PGRST204"].includes(result.code)) {
    result = await loadRows<InterfaithIndex["units"][number]>(client, "interfaith_units", fields, scope);
  }
  return { units: result.rows.sort((a, b) => a.name.localeCompare(b.name)), error: result.error };
}

export async function loadInterfaithLocator(client: Client) {
  const fields = "id,name,day_of_week,start_time";
  const unitFields = "id,stake_id,name,address";
  let result = await loadRows<InterfaithLocatorRow>(client, "interfaith_meetings",
    `${fields},interfaith_units!inner(${unitFields},city)`);
  if (result.code && ["42703", "PGRST204"].includes(result.code)) {
    result = await loadRows<InterfaithLocatorRow>(client, "interfaith_meetings",
      `${fields},interfaith_units!inner(${unitFields})`);
  }
  return { rows: result.rows, loadError: result.error };
}

export async function loadInterfaithDetails(client: Client, unitId: string) {
  const scope = { column: "unit_id", id: unitId };
  const [links, meetings, callings, contacts, assignments, focusPeople] = await Promise.all([
    loadRows<InterfaithDetails["links"][number]>(client, "interfaith_links", "id,label,url", scope),
    loadRows<InterfaithDetails["meetings"][number]>(client, "interfaith_meetings", "id,name,day_of_week,start_time,notes", scope),
    loadRows<InterfaithDetails["callings"][number]>(client, "interfaith_callings", "id,name,group_name", scope),
    loadRows<InterfaithDetails["contacts"][number]>(client, "interfaith_contacts", "id,name,phone,email", scope),
    loadRows<InterfaithDetails["assignments"][number]>(client, "interfaith_assignments", "id,calling_id,contact_id", scope),
    loadRows<InterfaithDetails["focusPeople"][number]>(client, "interfaith_focus_people", "id,contact_id,notes", scope),
  ]);
  const error = links.error ?? meetings.error ?? callings.error ?? contacts.error ?? assignments.error ?? focusPeople.error;
  const details: InterfaithDetails | null = error ? null : {
    links: links.rows.sort((a, b) => a.label.localeCompare(b.label)),
    meetings: meetings.rows.sort((a, b) => (a.day_of_week ?? 7) - (b.day_of_week ?? 7)
      || a.start_time.localeCompare(b.start_time) || a.name.localeCompare(b.name)),
    callings: callings.rows.sort((a, b) => (a.group_name ?? "").localeCompare(b.group_name ?? "") || a.name.localeCompare(b.name)),
    contacts: contacts.rows.sort((a, b) => a.name.localeCompare(b.name)),
    assignments: assignments.rows,
    focusPeople: focusPeople.rows,
  };
  return { details, error };
}
