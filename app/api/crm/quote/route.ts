import { NextResponse } from "next/server";
import { chatCompletion, freeLlmConfigured } from "@/lib/free-llm";
import { SYSTEM_PROMPT } from "@/lib/knowledge";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

function parseJsonResponse(text: string): {
  concepto?: string;
  lineas?: { descripcion: string; cantidad: number; precio_unitario: number }[];
  notas?: string;
} | null {
  let clean = text.replace(/```json/gi, "").trim();
  const start = clean.indexOf("{");
  const end = clean.lastIndexOf("}");
  if (start === -1 || end === -1) return null;
  try {
    const parsed = JSON.parse(clean.slice(start, end + 1));
    return {
      concepto: typeof parsed.concepto === "string" ? parsed.concepto : undefined,
      lineas: Array.isArray(parsed.lineas)
        ? parsed.lineas.map((l: Record<string, unknown>) => ({
            descripcion: String(l.descripcion ?? "Servicio"),
            cantidad: Number(l.cantidad ?? 1) || 1,
            precio_unitario: Number(l.precio_unitario ?? 0) || 0,
          }))
        : [],
      notas: typeof parsed.notas === "string" ? parsed.notas : undefined,
    };
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const leadId = body?.leadId as string | undefined;

    if (!leadId) {
      return NextResponse.json({ error: "Falta leadId" }, { status: 400 });
    }

    const { data: lead } = await supabase
      .from("leads")
      .select("*")
      .eq("id", leadId)
      .maybeSingle();

    if (!lead) {
      return NextResponse.json({ error: "Lead no encontrado" }, { status: 404 });
    }

    if (!freeLlmConfigured()) {
      return NextResponse.json(
        { error: "No hay ningún proveedor IA configurado." },
        { status: 500 }
      );
    }

    const systemPrompt = `${SYSTEM_PROMPT}

CRM / PROPOSICION COMERCIAL:
Eres el equipo comercial de Piratas de Nabia redactando una propuesta para un grupo o viaje.

INSTRUCCIONES:
- Genera una propuesta comercial para el lead: itinerario resumido, servicios y condiciones.
- Usa los precios del conocimiento (tarifas adulto/ninos, servicios) sin inventar precios fuera de ese contexto.
- Devuelve un JSON estricto con esta forma:
{
  "concepto": "Resumen ejecutivo de la propuesta",
  "lineas": [{"descripcion": "Concepto", "cantidad": 1, "precio_unitario": 0}],
  "notas": "Notas comerciales"
}
- Si el lead es grupo, prioriza lineas por servicios (viaje, catering, dinamizacion, decoracion).

Responde SOLO con JSON valido.`;

    const leadContext = [
      `Nombre: ${lead.nombre ?? "cliente"}`,
      `Ruta de interes: ${lead.ruta_interes ?? "por definir"}`,
      `Personas: ${lead.personas ?? "no especificado"}`,
      `Fecha deseada: ${lead.fecha_deseada ?? "sin fecha"}`,
      `Valor estimado: ${lead.valor ?? "no especificado"} EUR`,
      `Mensaje previo: ${lead.mensaje ?? ""}`,
    ].join("\n");

    const response = await chatCompletion(
      [{ role: "user", content: `Contexto del lead:\n${leadContext}` }],
      systemPrompt
    );

    const parsed = parseJsonResponse(response);
    const lineas =
      parsed?.lineas && parsed.lineas.length > 0
        ? parsed.lineas
        : [
            {
              descripcion: `${lead.ruta_interes ?? "Ruta turistica"} · ${lead.personas ?? 1} personas`,
              cantidad: lead.personas ?? 1,
              precio_unitario: Number(lead.valor ?? 0) || 0,
            },
          ];

    const subtotal = lineas.reduce(
      (s, l) => s + (Number(l.cantidad) || 0) * (Number(l.precio_unitario) || 0),
      0
    );
    const total = subtotal * 1.21;

    const { data: company } = await supabase
      .from("companies")
      .select("id")
      .order("name")
      .limit(1);
    const companyId = lead.company_id ?? company?.[0]?.id ?? null;

    const { count } = await supabase
      .from("crm_quotes")
      .select("id", { count: "exact", head: true })
      .eq("company_id", companyId);
    const numero = `${new Date().getFullYear()}-${String((count ?? 0) + 1).padStart(4, "0")}`;

    const { data: quote, error: quoteErr } = await supabase
      .from("crm_quotes")
      .insert({
        company_id: companyId,
        lead_id: lead.id,
        numero,
        cliente_nombre: lead.nombre ?? "Cliente",
        cliente_email: lead.email ?? null,
        cliente_telefono: lead.telefono ?? null,
        concepto: parsed?.concepto ?? `${lead.ruta_interes ?? "Ruta"} · ${lead.personas ?? 1} personas`,
        notas: parsed?.notas ?? null,
        validez_dias: 15,
        iva_pct: 21,
        estado: "borrador",
        total,
      })
      .select()
      .single();

    if (quoteErr) {
      return NextResponse.json(
        { error: `No se pudo crear la propuesta: ${quoteErr.message}` },
        { status: 500 }
      );
    }

    if (lineas.length > 0) {
      const items = lineas.map((l, i) => ({
        quote_id: quote.id,
        descripcion: l.descripcion,
        cantidad: l.cantidad,
        precio_unitario: l.precio_unitario,
        orden: i,
      }));
      const { error: itemsErr } = await supabase
        .from("crm_quote_items")
        .insert(items);
      if (itemsErr) {
        return NextResponse.json(
          { error: `Propuesta creada pero fallaron las lineas: ${itemsErr.message}` },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({ quote, lineas, total });
  } catch (error) {
    console.error("Error generando propuesta IA:", error);
    return NextResponse.json(
      { error: "Error interno del servidor al generar la propuesta" },
      { status: 500 }
    );
  }
}
