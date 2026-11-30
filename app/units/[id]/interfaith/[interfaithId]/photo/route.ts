import { z } from "zod";
import { buildingPhotoTypes } from "../../../../../../lib/directory";
import { interfaithPhotoBucket } from "../../../../../../lib/interfaith";
import { getViewer } from "../../../../../../lib/supabase";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const missing = () => new Response(null, { status: 404, headers });
const routeParams = z.object({ id: z.uuid(), interfaithId: z.uuid() });

export async function GET(_request: Request, { params }: { params: Promise<{ id: string; interfaithId: string }> }) {
  const route = routeParams.safeParse(await params);
  const viewer = await getViewer();
  if (!route.success || !viewer?.role) return missing();

  const { id, interfaithId } = route.data;
  const { data: unit } = await viewer.client.from("interfaith_units").select("photo_path")
    .eq("stake_id", id).eq("id", interfaithId).maybeSingle();
  if (!unit?.photo_path) return missing();

  const { data: photo } = await viewer.client.storage.from(interfaithPhotoBucket).download(unit.photo_path);
  if (!photo || !Object.hasOwn(buildingPhotoTypes, photo.type)) return missing();
  return new Response(photo, { headers: { ...headers, "Content-Type": photo.type } });
}
