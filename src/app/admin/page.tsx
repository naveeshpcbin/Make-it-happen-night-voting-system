import { redirect } from "next/navigation";
import { requireAdminContext } from "@/lib/auth/admin";
import { AdminDashboard } from "@/components/admin/AdminDashboard";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const auth = await requireAdminContext();
  if (!auth.ok) {
    redirect("/admin/login");
  }

  return <AdminDashboard adminEmail={auth.email} />;
}
