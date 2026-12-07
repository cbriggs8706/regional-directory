"use server";

import { z } from "zod";
import { formatBuildingAddress } from "../../lib/directory";
import { getViewer } from "../../lib/supabase";

const buildingIdsSchema = z.array(z.string().uuid()).max(50);

async function geocode(address: string) {
  const url = new URL("https://geocoding.geo.census.gov/geocoder/locations/onelineaddress");
  url.search = new URLSearchParams({ address, benchmark: "Public_AR_Current", format: "json" }).toString();
  try {
    const response = await fetch(url, { next: { revalidate: 86_400 }, signal: AbortSignal.timeout(6_000) });
    if (!response.ok) return null;
    const data = await response.json();
    const match = data.result?.addressMatches?.[0]?.coordinates;
    if (!Number.isFinite(match?.x) || !Number.isFinite(match?.y)) return null;
    return { longitude: Number(match.x), latitude: Number(match.y) };
  } catch {
    return null;
  }
}

export async function locateSacramentBuildings(ids: string[]) {
  const parsed = buildingIdsSchema.safeParse(ids);
  if (!parsed.success || !parsed.data.length) return [];
  const viewer = await getViewer();
  if (!viewer?.role) return [];

  const { data } = await viewer.client.from("buildings")
    .select("id,address,city,state,zip_code,agent_stake_id,photo_path")
    .in("id", [...new Set(parsed.data)]);

  return (await Promise.all((data ?? []).map(async (building) => {
    const point = building.address?.trim() ? await geocode(formatBuildingAddress(building)) : null;
    return point ? { id: building.id as string, ...point } : null;
  }))).filter((point) => point !== null);
}
