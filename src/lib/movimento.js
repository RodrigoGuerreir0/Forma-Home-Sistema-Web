"use client";
import { useEffect, useState } from "react";

// Peças de animação compartilhadas pelas telas. Tudo respeita "reduzir movimento" do sistema operacional
// (globals.css desliga transições e animações; aqui cuidamos do que é feito em JavaScript).

/** true quando a pessoa pediu menos movimento no sistema operacional. */
export function useMenosMovimento() {
  const [menos, setMenos] = useState(false);
  useEffect(() => {
    const m = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!m) return;
    setMenos(m.matches);
    const f = (e) => setMenos(e.matches);
    m.addEventListener?.("change", f);
    return () => m.removeEventListener?.("change", f);
  }, []);
  return menos;
}

// classes escritas por extenso para o Tailwind encontrá-las
const DE = {
  "bottom-2": "slide-in-from-bottom-2", "bottom-4": "slide-in-from-bottom-4", "top-2": "slide-in-from-top-2",
  "left-3": "slide-in-from-left-3", "right-4": "slide-in-from-right-4", nada: "",
};

/** Entrada escalonada: classes + atraso para o i-ésimo item de uma lista (só os primeiros `limite` animam). de: chave de DE. */
export function entrada(i, { passo = 40, limite = 20, de = "bottom-2" } = {}) {
  if (i >= limite) return { className: "", style: undefined };
  return {
    className: `animate-in fade-in ${DE[de] ?? ""} fill-mode-both duration-500`,
    style: { animationDelay: `${i * passo}ms` },
  };
}

/** Curva com "mola" usada nas pílulas deslizantes e barras flutuantes. */
export const MOLA = "cubic-bezier(.3,1.4,.5,1)";
export const MOLA_SUAVE = "cubic-bezier(.2,1.2,.4,1)";
