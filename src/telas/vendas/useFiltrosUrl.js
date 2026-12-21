"use client";
import { useCallback, useEffect, useState } from "react";
import { periodoSalvo, lembrar } from "./Periodo";

const ehIso = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || "");
const urlAtual = () => new URLSearchParams(typeof window === "undefined" ? "" : window.location.search);

/**
 * Período e filtros guardados na URL (?de=2026-12-01&ate=2026-12-21&canal=...): sobrevivem ao F5 e podem ser copiados.
 * Sem período na URL, usa o último escolhido nas abas de vendas. `extras`: { nome: valorPadrao } de outros filtros
 * (o valor padrão não vai para a URL). Devolve [filtros, mudar(parcial)].
 */
export function useFiltrosUrl(extras = {}) {
  const [f, setF] = useState(() => {
    const u = urlAtual();
    const de = u.get("de"), ate = u.get("ate");
    const p = ehIso(de) && ehIso(ate) && de <= ate ? { inicio: de, fim: ate } : periodoSalvo();
    const ex = Object.fromEntries(Object.entries(extras).map(([k, padrao]) => [k, u.get(k) ?? padrao]));
    return { ...ex, inicio: p.inicio, fim: p.fim };
  });

  const chave = JSON.stringify(f);
  useEffect(() => {
    lembrar({ inicio: f.inicio, fim: f.fim });
    const u = urlAtual();
    u.set("de", f.inicio);
    u.set("ate", f.fim);
    for (const [k, padrao] of Object.entries(extras)) {
      const v = f[k];
      if (v == null || v === "" || v === padrao) u.delete(k); else u.set(k, v);
    }
    const nova = `${window.location.pathname}?${u.toString()}${window.location.hash}`;
    if (nova !== `${window.location.pathname}${window.location.search}${window.location.hash}`) window.history.replaceState(null, "", nova);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);

  const mudar = useCallback((parcial) => setF((x) => ({ ...x, ...parcial })), []);
  return [f, mudar];
}

/** Endereço da aba Notas já filtrada (período + o que vier em `filtros`; valores vazios ficam de fora). */
export function linkNotas({ inicio, fim, ...filtros }) {
  const u = new URLSearchParams();
  if (inicio) u.set("de", inicio);
  if (fim) u.set("ate", fim);
  for (const [k, v] of Object.entries(filtros)) if (v != null && v !== "" && v !== "todos") u.set(k, v);
  return `/vendas/notas?${u.toString()}`;
}
