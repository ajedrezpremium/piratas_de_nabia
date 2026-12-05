export interface Company {
  id: string;
  name: string;
  slug: string | null;
}

export interface Profile {
  id: string;
  full_name: string | null;
  email: string | null;
  role: string;
}

export interface Task {
  id: string;
  company_id: string | null;
  cliente: string;
  proyecto: string | null;
  responsable: string | null;
  estado: string;
  proxima_accion: string | null;
  fecha: string | null;
  valor: string | null;
  notes: string | null;
  priority?: string | null;
  due_date?: string | null;
  assigned_to?: string | null;
  completed_at?: string | null;
  tags?: string[] | null;
  created_at: string;
}

export interface Lead {
  id: string;
  company_id: string | null;
  nombre: string | null;
  email: string | null;
  telefono: string | null;
  ruta_interes: string | null;
  fecha_deseada: string | null;
  personas: number | null;
  mensaje: string | null;
  origen: string | null;
  estado: string;
  valor?: number | string | null;
  tags?: string[] | null;
  lost_reason?: string | null;
  next_action?: string | null;
  next_action_at?: string | null;
  score?: number | null;
  notes?: string | null;
  first_response_at?: string | null;
  assigned_to?: string | null;
  updated_at?: string | null;
  created_at: string;
}

export interface Contact {
  id: string;
  company_id: string | null;
  nombre: string;
  cargo: string | null;
  email: string | null;
  telefono: string | null;
  web: string | null;
  notes: string | null;
  tags?: string[] | null;
  assigned_to?: string | null;
  last_contact_at?: string | null;
  created_at: string;
}

export interface Activity {
  id: string;
  company_id: string | null;
  entity_type: "lead" | "task" | "contact" | "quote" | "note";
  entity_id: string;
  action: string;
  summary: string | null;
  detail: Record<string, unknown> | null;
  actor_id: string | null;
  created_at: string;
}

export interface Quote {
  id: string;
  company_id: string | null;
  lead_id: string | null;
  contact_id: string | null;
  numero: string;
  cliente_nombre: string;
  cliente_email: string | null;
  cliente_telefono: string | null;
  concepto: string | null;
  notas: string | null;
  validez_dias: number;
  iva_pct: number;
  estado: "borrador" | "enviado" | "aceptado" | "rechazado";
  total: number;
  created_at: string;
  updated_at: string;
}

export interface QuoteItem {
  id?: string;
  quote_id?: string;
  descripcion: string;
  cantidad: number;
  precio_unitario: number;
  orden: number;
}

export interface AiDraft {
  id: string;
  company_id: string | null;
  lead_id: string;
  canal: "email" | "whatsapp";
  idioma: string;
  contenido: string;
  estado: "borrador" | "enviado" | "descartado";
  created_at: string;
}

export interface NpsRecord {
  id: string;
  company_id: string | null;
  lead_id: string;
  estado: "enviado" | "respondido" | "omitido";
  valor: number | null;
  comentario: string | null;
  created_at: string;
  responded_at: string | null;
}

export interface Template {
  id: string;
  company_id: string | null;
  nombre: string;
  canal: "email" | "whatsapp";
  asunto: string | null;
  cuerpo: string;
  created_at: string;
}
