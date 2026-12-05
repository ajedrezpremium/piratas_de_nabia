import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const nombre = String(body.nombre || "").trim();
    const email = String(body.email || "").trim();
    const telefono = String(body.telefono || "").trim();

    if (!nombre || (!email && !telefono)) {
      return NextResponse.json(
        { error: "Indica tu nombre y un email o teléfono de contacto." },
        { status: 400 }
      );
    }

    const personasNum = body.personas ? Number(body.personas) : null;
    const personas =
      personasNum && Number.isFinite(personasNum) ? personasNum : null;

    const { data, error } = await supabase.rpc("create_lead", {
      p_nombre: nombre,
      p_email: email || null,
      p_telefono: telefono || null,
      p_ruta: body.ruta_interes || null,
      p_fecha: body.fecha_deseada || null,
      p_personas: personas,
      p_mensaje: body.mensaje || null,
      p_idioma: body.idioma || "es",
    });

    if (error) {
      console.error("Lead error:", error);
      return NextResponse.json(
        { error: "No se pudo registrar la solicitud. Inténtalo de nuevo." },
        { status: 500 }
      );
    }

    return NextResponse.json({ id: data }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Solicitud no válida." },
      { status: 400 }
    );
  }
}
