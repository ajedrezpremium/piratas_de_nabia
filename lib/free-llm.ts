// Cadena de proveedores LLM gratuitos con fallback automático — PIRATAS DE NABIA
// Adaptado del patrón de VIGO AI ADMINISTRATION (lib/providers.ts + lib/llm.ts).
// Fuente del catálogo: github.com/mnfst/awesome-free-llm-apis
//
// Cadena: OpenRouter (primario, con rotación de modelos :free) → Groq → Gemini
// → Cohere → Cloudflare Workers AI → OVHcloud (anónimo, último recurso).
// Los proveedores sin claves en .env se saltan automáticamente.

interface ChatMessage {
  role: string;
  content: string;
}

interface Provider {
  name: string;
  endpoint: string;
  envKeyVar?: string;
  requiredEnvVars?: string[];
  defaultModel: string;
  envModelVar?: string;
  headers?: Record<string, string>;
  freeTierNotes: string;
}

const PROVIDERS: Record<string, Provider> = {
  openrouter: {
    name: "openrouter",
    endpoint: "https://openrouter.ai/api/v1/chat/completions",
    envKeyVar: "OPENROUTER_API_KEY",
    defaultModel: "openrouter/free",
    envModelVar: "OPENROUTER_MODEL",
    headers: {
      "HTTP-Referer": "https://piratasdenabia.com",
      "X-Title": "Piratas de Nabia - Demo IA",
    },
    freeTierNotes: "20 RPM · 50 req/día (modelos :free). Puede registrar prompts.",
  },
  groq: {
    name: "groq",
    endpoint: "https://api.groq.com/openai/v1/chat/completions",
    envKeyVar: "GROQ_API_KEY",
    defaultModel: "openai/gpt-oss-120b",
    envModelVar: "GROQ_MODEL",
    freeTierNotes: "30 RPM · 1.000 req/día · 200K tokens/día. Sin tarjeta.",
  },
  gemini: {
    name: "gemini",
    endpoint: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    envKeyVar: "GEMINI_API_KEY",
    defaultModel: "gemini-2.5-flash",
    envModelVar: "GEMINI_MODEL",
    freeTierNotes: "Free tier de AI Studio (aistudio.google.com). Puede registrar prompts.",
  },
  cohere: {
    name: "cohere",
    endpoint: "https://api.cohere.ai/compatibility/v1/chat/completions",
    envKeyVar: "COHERE_API_KEY",
    defaultModel: "command-r7b-12-2024",
    envModelVar: "COHERE_MODEL",
    freeTierNotes: "1.000 llamadas/mes · 20 RPM. Uso NO comercial en clave Trial.",
  },
  cloudflare: {
    name: "cloudflare",
    endpoint:
      "https://api.cloudflare.com/client/v4/accounts/{CLOUDFLARE_ACCOUNT_ID}/ai/v1/chat/completions",
    envKeyVar: "CLOUDFLARE_API_KEY",
    requiredEnvVars: ["CLOUDFLARE_ACCOUNT_ID"],
    defaultModel: "@cf/openai/gpt-oss-120b",
    envModelVar: "CLOUDFLARE_MODEL",
    freeTierNotes: "10.000 neurons/día compartidas. Sin tarjeta.",
  },
  ovh: {
    name: "ovh",
    endpoint: "https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions",
    defaultModel: "Meta-Llama-3_3-70B-Instruct",
    envModelVar: "OVHAI_MODEL",
    freeTierNotes:
      "Anónimo: 2 RPM por IP y modelo, sin registro. Hosting UE. Modelo no-reasoning (gpt-oss devuelve content vacío con max_tokens bajos).",
  },
};

function providerConfigured(p: Provider): boolean {
  const vars = [p.envKeyVar, ...(p.requiredEnvVars ?? [])].filter(Boolean) as string[];
  return vars.every((v) => Boolean(process.env[v]));
}

function providerModel(p: Provider): string {
  const override = p.envModelVar ? process.env[p.envModelVar] : undefined;
  return override || p.defaultModel;
}

function providerEndpoint(p: Provider): string {
  return p.endpoint.replace(/\{([A-Z_][A-Z0-9_]*)\}/g, (m, v: string) => process.env[v] || m);
}

/** true si hay algún proveedor con clave configurado (OVH anónimo no cuenta) */
export function freeLlmConfigured(): boolean {
  return Object.values(PROVIDERS).some(
    (p) => p.envKeyVar !== undefined && providerConfigured(p)
  );
}

const TIMEOUT_MS = 30_000;

async function withTimeout(p: Promise<Response>, ms: number): Promise<Response> {
  return Promise.race([
    p,
    new Promise<Response>((_, reject) =>
      setTimeout(() => reject(new Error("timeout")), ms)
    ),
  ]);
}

async function callOpenAICompat(
  prov: Provider,
  model: string,
  messages: ChatMessage[],
  systemPrompt: string
): Promise<string> {
  const key = prov.envKeyVar ? process.env[prov.envKeyVar] : undefined;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(prov.headers ?? {}),
  };
  if (key) headers.Authorization = `Bearer ${key}`;

  const res = await withTimeout(
    fetch(providerEndpoint(prov), {
      method: "POST",
      headers,
      body: JSON.stringify({
        model,
        messages: [{ role: "system", content: systemPrompt }, ...messages],
        temperature: 0.7,
        max_tokens: 1024,
      }),
    }),
    TIMEOUT_MS
  );

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`${prov.name} ${res.status}: ${body.slice(0, 200)}`);
  }
  const data = await res.json();
  const text: string | undefined = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error(`${prov.name}: respuesta vacía`);
  return text;
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Cadena de fallback con el contrato original: devuelve el texto de la respuesta
 * del primer proveedor que responde. Lanza si todos fallan.
 */
export async function chatCompletion(
  messages: ChatMessage[],
  systemPrompt: string
): Promise<string> {
  const errors: string[] = [];

  // 1. OpenRouter — primario, conserva su rotación histórica de modelos :free
  const or = PROVIDERS.openrouter;
  if (providerConfigured(or)) {
    const openrouterModels = [
      providerModel(or),
      "meta-llama/llama-3.3-70b-instruct:free",
      "nousresearch/hermes-3-llama-3.1-405b:free",
      "meta-llama/llama-3.2-3b-instruct:free",
    ];
    for (const model of openrouterModels) {
      try {
        const text = await callOpenAICompat(or, model, messages, systemPrompt);
        if (text) return text;
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        errors.push(`openrouter[${model}]: ${msg}`);
        console.warn(`openrouter ${model} falló:`, msg);
        if (msg.includes("429")) await delay(1500);
      }
    }
  }

  // 2. Proveedores de refuerzo, en orden
  for (const name of ["groq", "gemini", "cohere", "cloudflare", "ovh"]) {
    const prov = PROVIDERS[name];
    if (!providerConfigured(prov)) continue;
    try {
      const text = await callOpenAICompat(prov, providerModel(prov), messages, systemPrompt);
      if (text) return text;
      errors.push(`${name}: respuesta vacía`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      errors.push(`${name}: ${msg}`);
      console.warn(`[free-llm] ${name} falló:`, msg);
    }
  }

  throw new Error(`Todos los proveedores fallaron → ${errors.join(" | ")}`);
}
