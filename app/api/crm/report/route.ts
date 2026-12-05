import { NextResponse } from "next/server";
import { generateDailyReport } from "@/lib/daily-report";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const fecha: string =
      typeof body?.fecha === "string" && body.fecha
        ? body.fecha
        : new Date().toISOString().slice(0, 10);

    const contenido = await generateDailyReport(fecha);

    const { data: company } = await supabase
      .from("companies")
      .select("id")
      .order("name")
      .limit(1);
    const { error } = await supabase.from("crm_daily_reports").insert({
      company_id: company?.[0]?.id ?? null,
      fecha,
      contenido,
    });

    if (error) {
      return NextResponse.json(
        { error: `No se pudo guardar el informe: ${error.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({ report: contenido, fecha });
  } catch (error) {
    console.error("Error generando informe diario IA:", error);
    return NextResponse.json(
      { error: "Error interno del servidor al generar el informe" },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const fecha = searchParams.get("fecha") || new Date().toISOString().slice(0, 10);

  const { data } = await supabase
    .from("crm_daily_reports")
    .select("*")
    .eq("fecha", fecha)
    .order("created_at", { ascending: false })
    .limit(1);

  const report = data?.[0];
  return NextResponse.json({
    report: report?.contenido ?? null,
    fecha,
    stored: Boolean(report),
  });
}
