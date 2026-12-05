import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ChangePasswordForm from "@/components/admin/ChangePasswordForm";

export const dynamic = "force-dynamic";

export default async function CuentaPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/admin/cuenta");

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">Mi cuenta</h1>
        <p className="mt-1 text-sm text-slate-500">
          Cambia tu contraseña temporal por una tuya.
        </p>
      </div>
      <ChangePasswordForm email={user.email || ""} />
    </div>
  );
}
