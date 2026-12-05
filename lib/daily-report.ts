import { chatCompletion, freeLlmConfigured } from "./free-llm";
import { SYSTEM_PROMPT } from "./knowledge";
import { supabase } from "./supabase";

export async function buildDailyContext(dateIso: string) {
  const { data: leads } = await supabase
    .from("leads")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(300);
  const { data: tasks } = await supabase
    .from("crm_tasks")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);

  const activeStates = ["Nuevo", "Contactado", "Presupuesto", "Reserva confirmada"];
  const cold = (leads ?? []).filter(
    (l) =>
      (activeStates.includes(l.estado ?? "")) &&
      Date.now() - new Date(l.created_at).getTime() > 3600 * 1000
  );
  const pipeline = (leads ?? []).filter(
    (l) => !["Cerrado", "Perdido"].includes(l.estado ?? "")
  );
  const openTasks = (tasks ?? []).filter(
    (t) => !["Cerrado", "Perdido"].includes(t.estado ?? "")
  );
  const pipelineValue = pipeline.reduce(
    (s, l) => s + (Number(l.valor) ?? 0),
    0
  );

  const context = [
    `FECHA: ${dateIso}`,
    `LEADS ACTIVOS (estado caliente):`,
    (pipeline ?? [])
      .slice(0, 25)
      .map(
        (l) =>
          `- ${l.nombre ?? "Sin nombre"} | ruta: ${l.ruta_interes ?? "por definir"} | personas: ${l.personas ?? "?"} | fecha: ${l.fecha_deseada ?? "—"} | valor: ${l.valor ?? 0} EUR | estado: ${l.estado} | origen: ${l.origen ?? "—"} | creado: ${l.created_at.slice(0, 10)}`
      )
      .join("\n"),
    `PIPELINE ABIERTO: ${pipelineValue} EUR en ${pipeline?.length ?? 0} oportunidades.`,
    `TAREAS ABIERTAS: ${openTasks.length}`,
    (openTasks ?? [])
      .slice(0, 20)
      .map(
        (t) =>
          `- ${t.cliente} | proyecto: ${t.proyecto ?? "—"} | estado: ${t.estado} | proxima accion: ${t.proxima_accion ?? "—"} | fecha: ${t.fecha ?? "—"} | valor: ${t.valor ?? 0} EUR`
      )
      .join("\n"),
    `LEADS SIN RESPUESTA +1H (alerta): ${cold.length}`,
    (cold ?? [])
      .slice(0, 10)
      .map(
        (l) =>
          `- ${l.nombre ?? "Sin nombre"} | ${l.ruta_interes ?? "ruta por definir"} | creado: ${l.created_at.slice(0, 10)}`
      )
      .join("\n"),
  ].join("\n");

  return { context, coldCount: cold.length };
}

export async function generateDailyReport(dateIso: string): Promise<string> {
  const { context, coldCount } = await buildDailyContext(dateIso);

  const systemPrompt = `${SYSTEM_PROMPT}

CRM / INFORME DIARIO:
Eres el equipo comercial de Piratas de Nabia redactando el informe ejecutivo diario.

INSTRUCCIONES:
- Genera un informe ejecutivo en español, directo y accionable.
- Incluye: resumen del dia, leads activos destacados, tareas urgentes, pipeline abierto y alertas de leads sin respuesta.
- Cuando haya ${coldCount} leads sin respuesta de mas de 1 hora, destaca la prioridad de contacto.
- No inventes datos. Usa un tono profesional y comercial.

Responde SOLO con el informe (titulo, resumen, datos y prioridades).`;

  const response = await chatCompletion(
    [{ role: "user", content: `Contexto del dia ${dateIso}:\n${context}` }],
    systemPrompt
  );
  return response.trim();
}
