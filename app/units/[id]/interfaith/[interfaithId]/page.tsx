import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { DirectoryPage } from "../../../../directory-page";
import { getViewer } from "../../../../../lib/supabase";

export const dynamic = "force-dynamic";

export default async function InterfaithUnitPage({ params }: {
  params: Promise<{ id: string; interfaithId: string }>;
}) {
  const viewer = await getViewer();
  if (!viewer?.role) redirect("/");

  const route = z.object({ id: z.uuid(), interfaithId: z.uuid() }).safeParse(await params);
  if (!route.success) notFound();
  return <DirectoryPage viewer={viewer} unitId={route.data.id.toLowerCase()} interfaithUnitId={route.data.interfaithId.toLowerCase()} />;
}
