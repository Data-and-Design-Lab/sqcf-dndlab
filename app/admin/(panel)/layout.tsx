import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import { mediaBaseUrl } from "@/lib/media";
import { uploadsEnabled } from "@/lib/mediaStore";
import { AdminShell } from "../_components/AdminShell";

export const dynamic = "force-dynamic";
export const metadata = { title: "SQCF Admin", robots: { index: false } };

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  if (!isAdmin()) redirect("/admin/login");
  return (
    <AdminShell settings={{ mediaBaseUrl: mediaBaseUrl(), uploadsEnabled: uploadsEnabled() }}>
      {children}
    </AdminShell>
  );
}
