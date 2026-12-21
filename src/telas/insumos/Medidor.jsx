"use client";
import { useEffect, useState } from "react";
import { MOLA_SUAVE } from "@/lib/movimento";
import { NIVEL, nivelDe } from "./comum";

/**
 * Medidor de nível: barra do estoque com a marca do mínimo e a faixa de atenção (mínimo até 1,5×).
 * A escala vai até 2× o mínimo (ou até o estoque, se for maior), então a marca fica no meio quando está tudo perto.
 */
export function Medidor({ estoque, minimo, className = "", testid }) {
  const n = nivelDe(estoque, minimo);
  const est = Math.max(0, Number(estoque) || 0);
  const temMin = minimo > 0;
  const escala = temMin ? Math.max(minimo * 2, est) : est || 1;
  const largura = temMin ? Math.min(100, (est / escala) * 100) : est > 0 ? 100 : 0;
  const marca = temMin ? (minimo / escala) * 100 : null;
  const faixa = temMin ? (Math.min(minimo * 1.5, escala) / escala) * 100 - marca : 0;
  // a barra cresce do zero ao aparecer
  const [pronto, setPronto] = useState(false);
  useEffect(() => {
    const r = requestAnimationFrame(() => setPronto(true));
    return () => cancelAnimationFrame(r);
  }, []);
  return (
    <div className={`relative h-2 rounded-full bg-neutro-100 ${className}`} data-testid={testid} data-nivel={n} role="meter"
      aria-valuemin={0} aria-valuemax={escala} aria-valuenow={est} aria-label={NIVEL[n].label}>
      {marca !== null && <span aria-hidden className="absolute inset-y-0 bg-amber-100" style={{ left: `${marca}%`, width: `${faixa}%` }} />}
      <span aria-hidden className={`absolute inset-y-0 left-0 rounded-full transition-[width,background-color] duration-700 ${NIVEL[n].barra}`}
        style={{ width: `${pronto ? largura : 0}%`, transitionTimingFunction: MOLA_SUAVE }} />
      {marca !== null && (
        <span aria-hidden title="Mínimo" className="absolute -top-1 -bottom-1 w-0.5 -translate-x-1/2 rounded-full bg-neutro-800/70 transition-[left] duration-500"
          style={{ left: `${marca}%` }} />
      )}
    </div>
  );
}

/** Selo do nível (Crítico / Atenção / OK / Sem mínimo). */
export function SeloNivel({ n, pct, testid }) {
  return (
    <span data-testid={testid} data-nivel={n}
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold ${NIVEL[n].selo}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${NIVEL[n].ponto} ${n === "critico" ? "motion-safe:animate-pulse" : ""}`} />
      {NIVEL[n].label}
      {pct != null && <span className="font-normal opacity-80 tnum">{Math.round(pct * 100)}%</span>}
    </span>
  );
}
