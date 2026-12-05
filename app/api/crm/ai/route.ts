import { NextResponse } from "next/server";
import { chatCompletion, freeLlmConfigured } from "@/lib/free-llm";
import { SYSTEM_PROMPT } from "@/lib/knowledge";
import { supabase } from "@/lib/supabase";

const LANGUAGE_NAMES: Record<string, string> = {
  es: "español",
  en: "english",
  pt: "portugués",
  fr: "francés",
  de: "alemán",
};

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const leadId = body?.leadId as string | undefined;
    const idioma: string = typeof body?.idioma === "string" ? body.idioma : "es";
    const canal: "email" | "whatsapp" = body?.canal === "whatsapp" ? "whatsapp" : "email";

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
        {
          error:
            "No hay ningún proveedor IA configurado. Revisa las variables de entorno (OPENROUTER_API_KEY, GROQ_API_KEY, COHERE_API_KEY…).",
        },
        { status: 500 }
      );
    }

    const language = LANGUAGE_NAMES[idioma] ?? "español";

    const systemPrompt = `${SYSTEM_PROMPT}

CRM / FLUJO COMERCIAL (BORRADOR IA):
Eres el equipo comercial de Piratas de Nabia redactando la respuesta a un prospecto que ha solicitado un viaje.

INSTRUCCIONES DE REDACCION:
- Idioma de la respuesta: ${language}.
- Canal: ${canal === "email" ? "email profesional y cálido" : "WhatsApp, cercano y directo"}.
- Contexto del lead: nombre, ruta de interés, personas, fecha deseada, mensaje previo, valor estimado, empresa.
- Redacta una respuesta natural, cálida y profesional que avance la conversación: confirme disponibilidad/precio si procede, haga preguntas precisas o proponga el siguiente paso.
- NO inventes precios, fechas ni disponibilidad. Si no consta en el contexto, no lo afirmes.
- Sin markdown ni bloques técnicos. Texto plano.

Responde SOLO con el cuerpo del mensaje (sin asunto).`;

    const leadContext = [
      `Nombre: ${lead.nombre ?? "cliente"}`,
      `Ruta de interés: ${lead.ruta_interes ?? "por definir"}`,
      `Personas: ${lead.personas ?? "no especificado"}`,
      `Fecha deseada: ${lead.fecha_deseada ?? "sin fecha"}`,
      `Valor estimado: ${lead.valor ?? "no especificado"} EUR`,
      `Mensaje previo: ${lead.mensaje ?? ""}`,
      `Estado actual: ${lead.estado ?? "Nuevo"}`,
    ].join("\n");

    const response = await chatCompletion(
      [{ role: "user", content: `Contexto del lead:\n${leadContext}` }],
      systemPrompt
    );

    const contenido = response.trim();

    const { data: draft, error } = await supabase
      .from("crm_ai_drafts")
      .insert({
        company_id: lead.company_id,
        lead_id: lead.id,
        canal,
        idioma,
        contenido,
        estado: "borrador",
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { error: `No se pudo guardar el borrador: ${error.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({ draft });
  } catch (error) {
    console.error("Error en CRM IA draft:", error);
    return NextResponse.json(
      { error: "Error interno del servidor al redactar la respuesta" },
      { status: 500 }
    );
  }
}
