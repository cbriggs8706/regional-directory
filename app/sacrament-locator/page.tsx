import { redirect } from "next/navigation";
import { getViewer } from "../../lib/supabase";
import { DirectoryPage } from "../directory-page";

export const dynamic = "force-dynamic";

export default async function SacramentLocatorPage() {
  const viewer = await getViewer();
  if (!viewer?.role) redirect("/");
  return <DirectoryPage viewer={viewer} sacramentLocator />;
}
