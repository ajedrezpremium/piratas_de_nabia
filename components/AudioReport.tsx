"use client";

import { useEffect, useRef, useState } from "react";

export type VoiceGender = "female" | "male";

const FEMALE_HINTS = [
  "paz", "sara", "elvira", "maria", "maría", "ana", "carla", "lucia", "lucía",
  "esther", "eva", "clara", "irene", "alba", "nuria", "rocio", "rocío", "silvia",
  "google es spanish female", "google es es-419 female", "google spanish female",
];

const MALE_HINTS = [
  "pablo", "jorge", "diego", "enrique", "raul", "raúl", "david", "alvaro",
  "álvaro", "mark", "guy", "ryan", "alex", "fred", "george", "daniel",
  "duarte", "felipe", "ricardo", "joao", "joão", "thomas", "paul", "henri",
  "guillaume", "stefan", "hans", "klaus", "konrad", "markus",
  "google uk english male", "google es spanish male", "google es es-419 male",
];

function pickVoice(
  voices: SpeechSynthesisVoice[],
  lang: string,
  gender: VoiceGender
): SpeechSynthesisVoice | undefined {
  const prefix = lang.split("-")[0].toLowerCase();
  const candidates = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
  const pool = candidates.length ? candidates : voices;
  const hints = gender === "female" ? FEMALE_HINTS : MALE_HINTS;
  return pool.find((v) => hints.some((h) => v.name.toLowerCase().includes(h))) || pool[0];
}

function speak(
  text: string,
  lang: string,
  gender: VoiceGender,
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

export default function AudioReport({
  text,
  lang = "es-ES",
  gender = "female",
}: {
  text: string;
  lang?: string;
  gender?: VoiceGender;
}) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const utterRef = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    const load = () => setVoices(window.speechSynthesis.getVoices());
    load();
    window.speechSynthesis.addEventListener?.("voiceschanged", load);
    return () => window.speechSynthesis.removeEventListener?.("voiceschanged", load);
  }, []);

  function speakNow() {
    if (!text) return;
    speak(text, lang, gender, voices);
    utterRef.current = null;
  }

  if (typeof window === "undefined" || !window.speechSynthesis) {
    return <span className="text-xs text-slate-400">Voz no disponible en este navegador.</span>;
  }

  return (
    <button
      type="button"
      onClick={speakNow}
      disabled={!text}
      className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
    >
      🔊 Escuchar resumen con voz {gender === "female" ? "femenina" : "masculina"}
    </button>
  );
}
