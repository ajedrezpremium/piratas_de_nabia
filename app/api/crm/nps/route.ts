import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const leadId = body?.leadId as string | undefined;
    const valor = typeof body?.valor === "number" ? body.valor : null;
    const comentario: string | null =
      typeof body?.comentario === "string" ? body.comentario : null;

    if (!leadId) {
      return NextResponse.json({ error: "Falta leadId" }, { status: 400 });
    }

    const { data: lead } = await supabase
      .from("leads")
      .select("id, company_id, estado")
      .eq("id", leadId)
      .maybeSingle();

    if (!lead) {
      return NextResponse.json({ error: "Lead no encontrado" }, { status: 404 });
    }

    const { data: existing } = await supabase
      .from("crm_nps")
      .select("*")
      .eq("lead_id", leadId)
      .order("created_at", { ascending: false })
      .limit(1);

    const latest = existing?.[0];
    let npsId = latest?.id ?? null;
    let nps: Record<string, unknown> = { ...(latest ?? { estado: "enviado" }) };

    if (npsId) {
      const { data: updated, error: updErr } = await supabase
        .from("crm_nps")
        .update({
          estado: valor != null || comentario != null ? "respondido" : "enviado",
          valor: valor ?? latest?.valor ?? null,
          comentario: comentario ?? latest?.comentario ?? null,
          responded_at: valor != null || comentario != null ? new Date().toISOString() : latest?.responded_at ?? null,
        })
        .eq("id", npsId)
        .select()
        .single();
      if (updErr) {
        return NextResponse.json(
          { error: `No se pudo guardar el NPS: ${updErr.message}` },
          { status: 500 }
        );
      }
      nps = updated;
      npsId = updated.id;
    } else {
      const { data: created, error: insErr } = await supabase
        .from("crm_nps")
        .insert({
          company_id: lead.company_id,
          lead_id: leadId,
          estado: "enviado",
        })
        .select()
        .single();
      if (insErr) {
        return NextResponse.json(
          { error: `No se pudo registrar el envío del NPS: ${insErr.message}` },
          { status: 500 }
        );
      }
      nps = created;
      npsId = created.id;
    }

    return NextResponse.json({ nps });
  } catch (error) {
    console.error("Error en CRM NPS:", error);
    return NextResponse.json(
      { error: "Error interno del servidor al gestionar el NPS" },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const leadId = searchParams.get("leadId");

  if (!leadId) {
    return NextResponse.json({ error: "Falta leadId" }, { status: 400 });
  }

  const { data } = await supabase
    .from("crm_nps")
    .select("*")
    .eq("lead_id", leadId)
    .order("created_at", { ascending: false })
    .limit(1);

  return NextResponse.json({ nps: data?.[0] ?? null });
}
