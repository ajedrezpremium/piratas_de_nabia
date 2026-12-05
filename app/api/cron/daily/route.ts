import { NextResponse } from "next/server";
import { generateDailyReport } from "@/lib/daily-report";

export const dynamic = "force-dynamic";

// Cron diario de Vercel: /api/cron/daily -> 0 8 * * * (08:00)
export async function GET() {
  try {
    const fecha = new Date().toISOString().slice(0, 10);
    const report = await generateDailyReport(fecha);
    return NextResponse.json({ report, fecha, generated: true });
  } catch (error) {
    console.error("Error en cron informe diario IA:", error);
    return NextResponse.json(
      { error: "Error generando el informe diario" },
      { status: 500 }
    );
  }
}
