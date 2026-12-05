import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AdminDashboard from "@/components/admin/AdminDashboard";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/admin");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, full_name, email")
    .eq("id", user.id)
    .maybeSingle();

  const [companies, tasks, leads, contacts] = await Promise.all([
    supabase.from("companies").select("id, name, slug").order("name"),
    supabase
      .from("crm_tasks")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(300),
    supabase
      .from("leads")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(300),
    supabase
      .from("crm_contacts")
      .select("*")
      .order("nombre")
      .limit(300),
  ]);

  return (
    <AdminDashboard
      role={profile?.role || "lectura"}
      userName={profile?.full_name || user.email || ""}
      userEmail={user.email || ""}
      initialCompanies={companies.data || []}
      initialTasks={tasks.data || []}
      initialLeads={leads.data || []}
      initialContacts={contacts.data || []}
    />
  );
}
