export type InterfaithUnitSummary = { id: string; stake_id: string; name: string; photo_path?: string | null };
export type InterfaithUnit = InterfaithUnitSummary & {
  address: string | null;
  city?: string | null;
  notes: string | null;
  website_url: string | null;
  facebook_urls: string[];
  photo_path: string | null;
};
export type InterfaithIndex = { units: InterfaithUnitSummary[]; error: string | null };
export type InterfaithLink = { id: string; label: string; url: string };
export type InterfaithMeeting = { id: string; name: string; day_of_week: number | null; start_time: string; notes: string | null };
export type InterfaithCalling = { id: string; name: string; group_name: string | null };
export type InterfaithContact = { id: string; name: string; phone: string | null; email: string | null };
export type InterfaithAssignment = { id: string; calling_id: string; contact_id: string };
export type InterfaithFocusPerson = { id: string; contact_id: string; notes: string | null };

export type InterfaithDetails = {
  links: InterfaithLink[];
  meetings: InterfaithMeeting[];
  callings: InterfaithCalling[];
  contacts: InterfaithContact[];
  assignments: InterfaithAssignment[];
  focusPeople: InterfaithFocusPerson[];
};

export const interfaithDays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export const interfaithPhotoBucket = "interfaith-photos";
export const interfaithMediaMigrationMessage = "Apply the 202611300054_interfaith_unit_media.sql migration in Supabase to enable interfaith photos and social links.";

export const interfaithMigrationMessage = "Interfaith setup is pending. Apply the 202611300053_interfaith_units.sql migration in Supabase.";

export function interfaithHref(unit: Pick<InterfaithUnitSummary, "id" | "stake_id">) {
  return `/units/${unit.stake_id}/interfaith/${unit.id}`;
}

export function interfaithPhotoUrl(unit: InterfaithUnitSummary) {
  return unit.photo_path ? `${interfaithHref(unit)}/photo?v=${encodeURIComponent(unit.photo_path.split("/").pop()!)}` : null;
}
