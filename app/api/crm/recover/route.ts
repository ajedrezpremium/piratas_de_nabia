import { NextResponse } from "next/server";
import { chatCompletion, freeLlmConfigured } from "@/lib/free-llm";
import { SYSTEM_PROMPT } from "@/lib/knowledge";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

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
        { error: "No hay ningún proveedor IA configurado." },
        { status: 500 }
      );
    }

    const systemPrompt = `${SYSTEM_PROMPT}

CRM / RE-ENGAGEMENT COMERCIAL:
Eres el equipo comercial de Piratas de Nabia intentando retomar una conversación con un prospecto.

INSTRUCCIONES:
- Contexto: el lead sigue en estado "${lead.estado ?? "Presupuesto"}". La conversacion pudo quedar en pausa o el lead no ha respondido en varios dias.
- Redacta un mensaje de recuperacion natural, cercano y comercial que re-engage al prospecto: recordar el viaje, resolver dudas, retomar el hilo.
- Idioma: ${LANGUAGE_NAMES[idioma] ?? "español"}. Canal: ${canal === "email" ? "email" : "WhatsApp"}.
- NO inventes datos. No prometas disponibilidad sin contexto.

Responde SOLO con el cuerpo del mensaje (sin asunto).`;

    const response = await chatCompletion(
      [
        {
          role: "user",
          content: `Contexto del lead:\nNombre: ${lead.nombre ?? "cliente"}\nRuta: ${lead.ruta_interes ?? "por definir"}\nPersonas: ${lead.personas ?? "?"}\nEstado: ${lead.estado ?? "Presupuesto"}\nMensaje previo: ${lead.mensaje ?? ""}`,
        },
      ],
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
        { error: `No se pudo guardar el borrador de recuperacion: ${error.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({ draft });
  } catch (error) {
    console.error("Error generando recuperacion:", error);
    return NextResponse.json(
      { error: "Error interno del servidor al redactar la recuperacion" },
      { status: 500 }
    );
  }
}
