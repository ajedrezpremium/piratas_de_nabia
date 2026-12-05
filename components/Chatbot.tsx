"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ChatMessage from "./ChatMessage";
import type { Message } from "@/types";

type Lang = "es" | "en" | "pt" | "fr" | "de";
type Gender = "female" | "male";
type Quick = { label: string; kind: "prompt" | "quote" | "human" };

type Strings = {
  online: string;
  subtitle: string;
  placeholder: string;
  welcome: string;
  quick: Quick[];
  human: string;
  leadTitle: string;
  leadName: string;
  leadContact: string;
  leadRoute: string;
  leadDate: string;
  leadPax: string;
  leadMsg: string;
  leadSend: string;
  leadCancel: string;
  leadOk: string;
  leadErr: string;
  leadRequired: string;
  error: string;
  voiceUnsupported: string;
  expand: string;
  restore: string;
  close: string;
  female: string;
  male: string;
  autoRead: string;
  powered: string;
};

const LANGS: Record<Lang, { label: string; speech: string }> = {
  es: { label: "ES", speech: "es-ES" },
  en: { label: "EN", speech: "en-US" },
  pt: { label: "PT", speech: "pt-PT" },
  fr: { label: "FR", speech: "fr-FR" },
  de: { label: "DE", speech: "de-DE" },
};

const ROUTES = [
  "Islas Cíes",
  "Isla de Ons",
  "San Simón",
  "Ruta del Mejillón",
  "Moaña-Vigo",
  "Sálvora y Ons",
  "Grupos / eventos",
  "Aún no lo sé",
];

const UI: Record<Lang, Strings> = {
  es: {
    online: "En línea · IA + humano",
    subtitle: "Agente pro · 24/7 · 5 idiomas",
    placeholder: "Rutas, horarios, precios…",
    welcome:
      "¡Hola! Soy **Nabi**, explorador de los 7 mares y guía de Piratas de Nabia. ⛵\n\nPregúntame por rutas, horarios, precios o grupos. También puedo prepararte un presupuesto en 30 segundos.",
    quick: [
      { label: "Rutas y precios", kind: "prompt" },
      { label: "Horarios", kind: "prompt" },
      { label: "Pedir presupuesto", kind: "quote" },
      { label: "Hablar con una persona", kind: "human" },
    ],
    human:
      "Puedes llamar al **986 320 048** o dejar tus datos y te llamamos nosotros. ¿Te preparo un presupuesto?",
    leadTitle: "Presupuesto en 30 segundos",
    leadName: "Nombre y apellidos",
    leadContact: "Email o teléfono",
    leadRoute: "Ruta de interés",
    leadDate: "Fecha aproximada",
    leadPax: "Nº de personas",
    leadMsg: "¿Algo que debamos saber?",
    leadSend: "Enviar solicitud",
    leadCancel: "Volver al chat",
    leadOk:
      "¡Recibido! Te contactamos en menos de 24 h. Si es urgente, llama al **986 320 048**.",
    leadErr:
      "No se pudo enviar. Inténtalo de nuevo o llama al **986 320 048**.",
    leadRequired: "Indica tu nombre y un email o teléfono.",
    error:
      "¡Tormenta digital! 🌊 No pude procesar tu mensaje. Inténtalo de nuevo o llama al **986 320 048**.",
    voiceUnsupported:
      "Tu navegador no permite dictado por voz. Escribe tu pregunta.",
    expand: "Maximizar",
    restore: "Restaurar",
    close: "Cerrar",
    female: "Mujer",
    male: "Hombre",
    autoRead: "Leer respuestas",
    powered: "Agente IA por Chess AI Agency",
  },
  en: {
    online: "Online · AI + human",
    subtitle: "Pro agent · 24/7 · 5 languages",
    placeholder: "Routes, timetables, prices…",
    welcome:
      "Hi! I'm **Nabi**, Piratas de Nabia's AI guide. ⛵\n\nAsk me about routes, timetables, prices or groups. I can also prepare a quote for you in 30 seconds.",
    quick: [
      { label: "Routes & prices", kind: "prompt" },
      { label: "Timetables", kind: "prompt" },
      { label: "Get a quote", kind: "quote" },
      { label: "Talk to a person", kind: "human" },
    ],
    human:
      "You can call **+34 986 320 048** or leave your details and we'll call you. Shall I prepare a quote?",
    leadTitle: "Get a quote in 30 seconds",
    leadName: "Full name",
    leadContact: "Email or phone",
    leadRoute: "Route of interest",
    leadDate: "Approximate date",
    leadPax: "Number of people",
    leadMsg: "Anything we should know?",
    leadSend: "Send request",
    leadCancel: "Back to chat",
    leadOk:
      "Got it! We'll contact you within 24 hours. If urgent, call **+34 986 320 048**.",
    leadErr: "Could not send. Please try again or call **+34 986 320 048**.",
    leadRequired: "Please enter your name and an email or phone.",
    error:
      "Digital storm! 🌊 I couldn't process your message. Try again or call **+34 986 320 048**.",
    voiceUnsupported:
      "Your browser doesn't support voice input. Please type your question.",
    expand: "Maximize",
    restore: "Restore",
    close: "Close",
    female: "Female",
    male: "Male",
    autoRead: "Read replies",
    powered: "AI agent by Chess AI Agency",
  },
  pt: {
    online: "Online · IA + humano",
    subtitle: "Agente pro · 24/7 · 5 idiomas",
    placeholder: "Rotas, horários, preços…",
    welcome:
      "Olá! Sou o **Nabi**, guia de Piratas de Nabia. ⛵\n\nPergunte-me sobre rotas, horários, preços ou grupos. Também posso preparar um orçamento em 30 segundos.",
    quick: [
      { label: "Rotas e preços", kind: "prompt" },
      { label: "Horários", kind: "prompt" },
      { label: "Pedir orçamento", kind: "quote" },
      { label: "Falar com uma pessoa", kind: "human" },
    ],
    human:
      "Pode ligar para **+34 986 320 048** ou deixar os seus dados e nós ligamos. Preparo um orçamento?",
    leadTitle: "Orçamento em 30 segundos",
    leadName: "Nome completo",
    leadContact: "Email ou telefone",
    leadRoute: "Rota de interesse",
    leadDate: "Data aproximada",
    leadPax: "Nº de pessoas",
    leadMsg: "Algo que devamos saber?",
    leadSend: "Enviar pedido",
    leadCancel: "Voltar ao chat",
    leadOk:
      "Recebido! Contactamos em menos de 24 h. Se for urgente, ligue **+34 986 320 048**.",
    leadErr:
      "Não foi possível enviar. Tente novamente ou ligue **+34 986 320 048**.",
    leadRequired: "Indique o nome e um email ou telefone.",
    error:
      "Tempestade digital! 🌊 Não consegui processar a mensagem. Tente novamente ou ligue **+34 986 320 048**.",
    voiceUnsupported:
      "O seu navegador não suporta ditado por voz. Escreva a pergunta.",
    expand: "Maximizar",
    restore: "Restaurar",
    close: "Fechar",
    female: "Mulher",
    male: "Homem",
    autoRead: "Ler respostas",
    powered: "Agente IA por Chess AI Agency",
  },
  fr: {
    online: "En ligne · IA + humain",
    subtitle: "Agent pro · 24/7 · 5 langues",
    placeholder: "Itinéraires, horaires, prix…",
    welcome:
      "Bonjour ! Je suis **Nabi**, guide de Piratas de Nabia. ⛵\n\nPosez-moi vos questions sur les itinéraires, horaires, prix ou groupes. Je peux aussi préparer un devis en 30 secondes.",
    quick: [
      { label: "Routes et prix", kind: "prompt" },
      { label: "Horaires", kind: "prompt" },
      { label: "Demander un devis", kind: "quote" },
      { label: "Parler à quelqu'un", kind: "human" },
    ],
    human:
      "Vous pouvez appeler le **+34 986 320 048** ou laisser vos coordonnées et nous vous rappelons. Je prépare un devis ?",
    leadTitle: "Devis en 30 secondes",
    leadName: "Nom complet",
    leadContact: "Email ou téléphone",
    leadRoute: "Itinéraire souhaité",
    leadDate: "Date approximative",
    leadPax: "Nombre de personnes",
    leadMsg: "Quelque chose à nous préciser ?",
    leadSend: "Envoyer la demande",
    leadCancel: "Retour au chat",
    leadOk:
      "Bien reçu ! Nous vous contactons sous 24 h. Urgent ? Appelez le **+34 986 320 048**.",
    leadErr:
      "Envoi impossible. Réessayez ou appelez le **+34 986 320 048**.",
    leadRequired: "Indiquez votre nom et un email ou téléphone.",
    error:
      "Tempête numérique ! 🌊 Je n'ai pas pu traiter votre message. Réessayez ou appelez le **+34 986 320 048**.",
    voiceUnsupported:
      "Votre navigateur ne prend pas en charge la dictée vocale. Écrivez votre question.",
    expand: "Agrandir",
    restore: "Restaurer",
    close: "Fermer",
    female: "Femme",
    male: "Homme",
    autoRead: "Lire les réponses",
    powered: "Agent IA par Chess AI Agency",
  },
  de: {
    online: "Online · KI + Mensch",
    subtitle: "Pro-Agent · 24/7 · 5 Sprachen",
    placeholder: "Routen, Fahrpläne, Preise…",
    welcome:
      "Hallo! Ich bin **Nabi**, der KI-Guide von Piratas de Nabia. ⛵\n\nFragen Sie mich nach Routen, Fahrplänen, Preisen oder Gruppen. Ich kann Ihnen auch in 30 Sekunden ein Angebot erstellen.",
    quick: [
      { label: "Routen & Preise", kind: "prompt" },
      { label: "Fahrpläne", kind: "prompt" },
      { label: "Angebot anfordern", kind: "quote" },
      { label: "Mit einem Menschen sprechen", kind: "human" },
    ],
    human:
      "Sie können **+34 986 320 048** anrufen oder Ihre Daten hinterlassen – wir rufen zurück. Soll ich ein Angebot vorbereiten?",
    leadTitle: "Angebot in 30 Sekunden",
    leadName: "Vollständiger Name",
    leadContact: "E-Mail oder Telefon",
    leadRoute: "Gewünschte Route",
    leadDate: "Ungefähres Datum",
    leadPax: "Anzahl Personen",
    leadMsg: "Gibt es etwas, das wir wissen sollten?",
    leadSend: "Anfrage senden",
    leadCancel: "Zurück zum Chat",
    leadOk:
      "Erhalten! Wir melden uns innerhalb von 24 Stunden. Dringend? Rufen Sie **+34 986 320 048** an.",
    leadErr:
      "Senden fehlgeschlagen. Versuchen Sie es erneut oder rufen Sie **+34 986 320 048** an.",
    leadRequired: "Bitte Namen und E-Mail oder Telefon angeben.",
    error:
      "Digitaler Sturm! 🌊 Ich konnte Ihre Nachricht nicht verarbeiten. Versuchen Sie es erneut oder rufen Sie **+34 986 320 048** an.",
    voiceUnsupported:
      "Ihr Browser unterstützt keine Spracheingabe. Bitte tippen Sie Ihre Frage.",
    expand: "Maximieren",
    restore: "Wiederherstellen",
    close: "Schließen",
    female: "Frau",
    male: "Mann",
    autoRead: "Antworten vorlesen",
    powered: "KI-Agent von Chess AI Agency",
  },
};

const FEMALE_HINTS = [
  "helena", "laura", "sabina", "monica", "mónica", "maria", "maría",
  "lucia", "lucía", "elvira", "zira", "aria", "jenny", "michelle",
  "samantha", "victoria", "karen", "hazel", "susan", "helia", "hélia",
  "joana", "luciana", "ines", "inês", "catarina", "amelie", "amélie",
  "audrey", "aurelie", "aurélie", "denise", "hortense", "julie",
  "katja", "hedda", "marlene", "vicki", "anna", "petra", "google español",
  "google us english", "google português", "google français", "google deutsch",
];

const MALE_HINTS = [
  "pablo", "jorge", "diego", "enrique", "raul", "raúl", "david", "alvaro",
  "álvaro", "mark", "guy", "ryan", "alex", "fred", "george", "daniel",
  "duarte", "felipe", "ricardo", "joao", "joão", "thomas", "paul", "henri",
  "guillaume", "stefan", "hans", "klaus", "konrad", "markus",
  "google uk english male",
];

function pickVoice(
  voices: SpeechSynthesisVoice[],
  lang: string,
  gender: Gender
): SpeechSynthesisVoice | undefined {
  const prefix = lang.split("-")[0].toLowerCase();
  const candidates = voices.filter((v) =>
    v.lang.toLowerCase().startsWith(prefix)
  );
  const pool = candidates.length ? candidates : voices;
  const hints = gender === "female" ? FEMALE_HINTS : MALE_HINTS;
  return (
    pool.find((v) => hints.some((h) => v.name.toLowerCase().includes(h))) ||
    pool[0]
  );
}

function speak(
  text: string,
  lang: string,
  gender: Gender,
  voices: SpeechSynthesisVoice[]
) {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const clean = text.replace(/[#*\[\]]/g, "");
  const utter = new SpeechSynthesisUtterance(clean);
  const voice = pickVoice(voices, lang, gender);
  if (voice) utter.voice = voice;
  utter.lang = lang;
  utter.rate = 1;
  utter.pitch = gender === "female" ? 1.12 : 0.84;
  window.speechSynthesis.speak(utter);
}

function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export default function Chatbot() {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [lang, setLang] = useState<Lang>("es");
  const [gender, setGender] = useState<Gender>("female");
  const [autoRead, setAutoRead] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    { id: "welcome", role: "assistant", content: UI.es.welcome },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [mode, setMode] = useState<"chat" | "lead">("chat");
  const [lead, setLead] = useState({
    nombre: "",
    contacto: "",
    ruta: "",
    fecha: "",
    personas: "",
    mensaje: "",
  });
  const [leadError, setLeadError] = useState<string | null>(null);
  const [leadSending, setLeadSending] = useState(false);

  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const prefsLoaded = useRef(false);
  const t = UI[lang];

  // Preferencias persistentes
  useEffect(() => {
    try {
      const saved = localStorage.getItem("nabi-prefs");
      if (saved) {
        const p = JSON.parse(saved);
        if (p.lang && UI[p.lang as Lang]) setLang(p.lang as Lang);
        if (p.gender === "male" || p.gender === "female") setGender(p.gender);
        if (typeof p.autoRead === "boolean") setAutoRead(p.autoRead);
      }
    } catch {
      /* ignore */
    }
    prefsLoaded.current = true;
  }, []);

  useEffect(() => {
    if (!prefsLoaded.current) return;
    try {
      localStorage.setItem(
        "nabi-prefs",
        JSON.stringify({ lang, gender, autoRead })
      );
    } catch {
      /* ignore */
    }
  }, [lang, gender, autoRead]);

  // Carga de voces del sistema
  useEffect(() => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    const load = () => {
      voicesRef.current = window.speechSynthesis.getVoices();
    };
    load();
    window.speechSynthesis.addEventListener?.("voiceschanged", load);
    return () => {
      window.speechSynthesis.removeEventListener?.("voiceschanged", load);
    };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, mode]);

  const handleCopy = useCallback((text: string) => {
    navigator.clipboard.writeText(text);
  }, []);

  const handleSpeak = useCallback(
    (text: string) => {
      speak(text, LANGS[lang].speech, gender, voicesRef.current);
    },
    [lang, gender]
  );

  function addAssistant(content: string) {
    setMessages((prev) => [
      ...prev,
      { id: newId(), role: "assistant", content },
    ]);
  }

  function changeLang(next: Lang) {
    setLang(next);
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id === "welcome") {
        return [{ id: "welcome", role: "assistant", content: UI[next].welcome }];
      }
      return prev;
    });
  }

  function startVoiceInput() {
    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      addAssistant(t.voiceUnsupported);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = LANGS[lang].speech;
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => setListening(true);
    recognition.onend = () => setListening(false);
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setInput(transcript);
      inputRef.current?.focus();
    };
    recognition.onerror = () => setListening(false);

    recognition.start();
  }

  async function sendMessage(text: string) {
    const clean = text.trim();
    if (!clean || loading) return;

    const userMsg: Message = { id: newId(), role: "user", content: clean };
    const history = [...messages, userMsg];

    setMessages(history);
    setInput("");
    setMode("chat");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: history.map((m) => ({ role: m.role, content: m.content })),
          language: lang,
        }),
      });

      if (!res.ok) throw new Error("Error en la respuesta");
      const data = await res.json();
      const content = String(data.response || "").trim() || t.error;

      setMessages((prev) => [
        ...prev,
        { id: newId(), role: "assistant", content },
      ]);

      if (autoRead) {
        speak(content, LANGS[lang].speech, gender, voicesRef.current);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: newId(), role: "assistant", content: t.error },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    void sendMessage(input);
  }

  function handleQuick(q: Quick) {
    if (q.kind === "quote") {
      setMode("lead");
      setLeadError(null);
      return;
    }
    if (q.kind === "human") {
      addAssistant(t.human);
      setMode("lead");
      setLeadError(null);
      return;
    }
    void sendMessage(q.label);
  }

  async function submitLead(e: React.FormEvent) {
    e.preventDefault();
    setLeadError(null);

    if (!lead.nombre.trim() || !lead.contacto.trim()) {
      setLeadError(t.leadRequired);
      return;
    }

    setLeadSending(true);
    const isEmail = lead.contacto.includes("@");
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: lead.nombre.trim(),
          email: isEmail ? lead.contacto.trim() : "",
          telefono: isEmail ? "" : lead.contacto.trim(),
          ruta_interes: lead.ruta || null,
          fecha_deseada: lead.fecha || null,
          personas: lead.personas ? Number(lead.personas) : null,
          mensaje: lead.mensaje || `Solicitud desde el chat (${lang})`,
          idioma: lang,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error");

      setLead({ nombre: "", contacto: "", ruta: "", fecha: "", personas: "", mensaje: "" });
      setMode("chat");
      addAssistant(t.leadOk);
    } catch {
      setLeadError(t.leadErr);
    } finally {
      setLeadSending(false);
    }
  }

  const panelCls = expanded
    ? "fixed inset-2 z-50 flex flex-col rounded-2xl border border-white/20 bg-white shadow-2xl sm:inset-auto sm:bottom-24 sm:right-6 sm:h-[82vh] sm:w-[760px] sm:max-w-[calc(100vw-3rem)]"
    : "fixed bottom-24 right-4 z-50 flex w-[380px] max-w-[calc(100vw-2rem)] flex-col rounded-2xl border border-white/20 bg-white shadow-2xl";

  const messagesMaxHeight = expanded ? "none" : "400px";

  return (
    <>
      {open && (
        <div className={panelCls}>
          {/* Cabecera */}
          <div className="flex items-center justify-between rounded-t-2xl bg-navy-900 px-4 py-3">
            <div className="flex items-center gap-3">
              <div className="relative flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-gold-400 to-amber-600 text-sm font-bold text-navy-900 shadow-sm">
                N
                <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-navy-900 bg-emerald-400" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">Nabi</p>
                <p className="text-[10px] text-emerald-300/90">{t.online}</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setExpanded((v) => !v)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-white/60 transition-colors hover:bg-white/10 hover:text-white"
                aria-label={expanded ? t.restore : t.expand}
                title={expanded ? t.restore : t.expand}
              >
                {expanded ? (
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 3H5a2 2 0 00-2 2v4m0 6v4a2 2 0 002 2h4m6-18h4a2 2 0 012 2v4m0 6v4a2 2 0 01-2 2h-4" />
                  </svg>
                ) : (
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
                  </svg>
                )}
              </button>
              <button
                onClick={() => setOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-white/60 transition-colors hover:bg-white/10 hover:text-white"
                aria-label={t.close}
                title={t.close}
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          {/* Barra pro: idioma, voz y lectura */}
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2">
            <label className="sr-only" htmlFor="nabi-lang">Idioma</label>
            <select
              id="nabi-lang"
              value={lang}
              onChange={(e) => changeLang(e.target.value as Lang)}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-navy-900 focus:border-ocean-500 focus:outline-none"
            >
              {(Object.keys(LANGS) as Lang[]).map((l) => (
                <option key={l} value={l}>{LANGS[l].label}</option>
              ))}
            </select>

            <div className="flex items-center overflow-hidden rounded-lg border border-slate-300 bg-white">
              <button
                type="button"
                onClick={() => setGender("female")}
                aria-pressed={gender === "female"}
                title={t.female}
                className={`px-2 py-1 text-xs font-semibold transition-colors ${gender === "female" ? "bg-navy-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}
              >
                ♀
              </button>
              <button
                type="button"
                onClick={() => setGender("male")}
                aria-pressed={gender === "male"}
                title={t.male}
                className={`px-2 py-1 text-xs font-semibold transition-colors ${gender === "male" ? "bg-navy-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}
              >
                ♂
              </button>
            </div>

            <button
              type="button"
              onClick={() => setAutoRead((v) => !v)}
              aria-pressed={autoRead}
              title={t.autoRead}
              className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold transition-colors ${
                autoRead
                  ? "border-ocean-500 bg-ocean-50 text-ocean-700"
                  : "border-slate-300 bg-white text-slate-500 hover:bg-slate-100"
              }`}
            >
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
              </svg>
              <span className="hidden sm:inline">{t.autoRead}</span>
            </button>

            <span className="ml-auto text-[10px] font-medium uppercase tracking-wider text-slate-400">
              {t.subtitle}
            </span>
          </div>

          {/* Mensajes / formulario de lead */}
          <div
            className="flex-1 space-y-4 overflow-y-auto bg-slate-50 p-4"
            style={{ maxHeight: messagesMaxHeight }}
            aria-live="polite"
          >
            {mode === "chat" ? (
              <>
                {messages.map((msg) => (
                  <ChatMessage
                    key={msg.id}
                    role={msg.role}
                    content={msg.content}
                    onSpeak={handleSpeak}
                    onCopy={handleCopy}
                  />
                ))}
                {loading && (
                  <div className="flex gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-gold-400 to-amber-600 text-sm font-bold text-navy-900">
                      N
                    </div>
                    <div className="rounded-2xl border border-white/20 bg-white px-4 py-2.5 shadow-sm">
                      <div className="flex gap-1">
                        <span className="h-2 w-2 animate-bounce rounded-full bg-gold-400" style={{ animationDelay: "0ms" }} />
                        <span className="h-2 w-2 animate-bounce rounded-full bg-gold-400" style={{ animationDelay: "150ms" }} />
                        <span className="h-2 w-2 animate-bounce rounded-full bg-gold-400" style={{ animationDelay: "300ms" }} />
                      </div>
                    </div>
                  </div>
                )}
                <div ref={endRef} />
              </>
            ) : (
              <form onSubmit={submitLead} className="space-y-2.5">
                <div className="mb-1 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-navy-900">{t.leadTitle}</h3>
                  <button
                    type="button"
                    onClick={() => setMode("chat")}
                    className="text-xs font-medium text-ocean-600 hover:underline"
                  >
                    {t.leadCancel}
                  </button>
                </div>
                <input
                  required
                  value={lead.nombre}
                  onChange={(e) => setLead({ ...lead, nombre: e.target.value })}
                  placeholder={t.leadName + " *"}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-navy-900 placeholder:text-slate-400 focus:border-ocean-500 focus:outline-none"
                />
                <input
                  required
                  value={lead.contacto}
                  onChange={(e) => setLead({ ...lead, contacto: e.target.value })}
                  placeholder={t.leadContact + " *"}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-navy-900 placeholder:text-slate-400 focus:border-ocean-500 focus:outline-none"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={lead.ruta}
                    onChange={(e) => setLead({ ...lead, ruta: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-2 py-2 text-xs text-navy-900 focus:border-ocean-500 focus:outline-none"
                  >
                    <option value="">{t.leadRoute}</option>
                    {ROUTES.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={lead.fecha}
                    onChange={(e) => setLead({ ...lead, fecha: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-white px-2 py-2 text-xs text-navy-900 focus:border-ocean-500 focus:outline-none"
                  />
                </div>
                <input
                  type="number"
                  min="1"
                  value={lead.personas}
                  onChange={(e) => setLead({ ...lead, personas: e.target.value })}
                  placeholder={t.leadPax}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-navy-900 placeholder:text-slate-400 focus:border-ocean-500 focus:outline-none"
                />
                <textarea
                  rows={2}
                  value={lead.mensaje}
                  onChange={(e) => setLead({ ...lead, mensaje: e.target.value })}
                  placeholder={t.leadMsg}
                  className="w-full resize-none rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-navy-900 placeholder:text-slate-400 focus:border-ocean-500 focus:outline-none"
                />
                {leadError && (
                  <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {leadError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={leadSending}
                  className="w-full rounded-xl bg-gradient-to-r from-ocean-500 to-teal-500 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-all hover:from-ocean-600 hover:to-teal-600 disabled:opacity-60"
                >
                  {leadSending ? "…" : t.leadSend}
                </button>
                <p className="text-center text-[10px] text-slate-400">
                  {t.powered}
                </p>
              </form>
            )}
          </div>

          {/* Acciones rápidas + entrada */}
          {mode === "chat" && (
            <>
              <div className="flex flex-wrap gap-1.5 border-t border-slate-200 bg-white px-3 pt-2">
                {t.quick.map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    onClick={() => handleQuick(q)}
                    disabled={loading}
                    className="whitespace-nowrap rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:border-ocean-300 hover:bg-ocean-50 hover:text-ocean-700 disabled:opacity-50"
                  >
                    {q.label}
                  </button>
                ))}
              </div>
              <form onSubmit={handleSend} className="flex items-center gap-2 p-3">
                <button
                  type="button"
                  onClick={startVoiceInput}
                  disabled={loading}
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                    listening
                      ? "animate-pulse bg-red-500 text-white"
                      : "bg-ocean-100 text-ocean-600 hover:bg-ocean-200"
                  }`}
                  aria-label="Entrada de voz"
                  title="Hablar"
                >
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                  </svg>
                </button>
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={t.placeholder}
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-navy-900 placeholder:text-slate-400 focus:border-ocean-400 focus:bg-white focus:outline-none"
                  disabled={loading}
                />
                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ocean-500 text-white transition-colors hover:bg-ocean-600 disabled:opacity-50"
                  aria-label="Enviar"
                >
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14M12 5l7 7-7 7" />
                  </svg>
                </button>
              </form>
            </>
          )}
        </div>
      )}

      <button
        onClick={() => setOpen(!open)}
        className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-gold-400 to-gold-600 text-2xl text-navy-900 shadow-lg shadow-gold-500/30 transition-all hover:scale-105 hover:shadow-gold-500/50"
        aria-label={open ? t.close : "Abrir chat"}
      >
        {open ? (
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        ) : (
          <span>⛵</span>
        )}
      </button>
    </>
  );
}
