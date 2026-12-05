"use client";

import { useEffect } from "react";

export default function PwaRegister() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) return;
    const timer = window.setTimeout(() => {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // SW no soportado: la PWA sigue funcionando como web app normal.
      });
    }, 2000);
    return () => window.clearTimeout(timer);
  }, []);

  return null;
}
