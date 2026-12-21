"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, ChevronDown, X } from "lucide-react";
import { Contador } from "@/components/Contador";
import { entrada } from "@/lib/movimento";

/**
 * Faixa "Precisa de você": cada pendência vira um chip com contador e link direto.
 * Clicar no chip abre a lista logo abaixo (uma de cada vez). Sem pendências: selo "Tudo em dia".
 * itens: [{ chave, texto, qtd, rotuloQtd?, icone, alerta, href, abrir, explicacao?, lista?: [{ id, titulo, detalhe, valor }] }]
 */
export function PrecisaDeVoce({ itens }) {
  const [aberto, setAberto] = useState(null);
  const ativos = itens.filter((i) => i.qtd);
  const sel = ativos.find((i) => i.chave === aberto) || null;

  useEffect(() => {
    if (!sel) return;
    const f = (e) => { if (e.key === "Escape") setAberto(null); };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [sel]);

  if (!ativos.length) {
    return (
      <section className="flex items-center gap-3 rounded-2xl border border-green-200 bg-gradient-to-r from-green-50 to-white px-4 py-3 animate-in fade-in slide-in-from-top-2 duration-500"
        data-testid="tudo-em-dia">
        <span className="grid place-items-center h-9 w-9 shrink-0 rounded-xl bg-green-500 text-white shadow-sm shadow-green-500/30 motion-safe:animate-in motion-safe:zoom-in-50 motion-safe:spin-in-12 duration-700">
          <CheckCircle2 className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-green-800">Tudo em dia</p>
          <p className="text-xs text-green-700/80">Nenhuma pendência nas áreas que você acompanha.</p>
        </div>
      </section>
    );
  }

  const total = ativos.reduce((t, i) => t + (typeof i.qtd === "number" && !i.rotuloQtd ? i.qtd : 1), 0);
  return (
    <section className="rounded-2xl border border-argila-200 bg-gradient-to-r from-argila-50/70 via-white to-white p-3 animate-in fade-in slide-in-from-top-2 duration-500"
      data-testid="precisa-de-voce" aria-label="Precisa de você">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="flex items-center gap-2 shrink-0 px-1">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full rounded-full bg-argila-400 opacity-75 motion-safe:animate-ping" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-argila-500" />
          </span>
          <span className="text-sm font-bold text-neutro-900">Precisa de você</span>
          <span className="grid place-items-center h-5 min-w-5 px-1.5 rounded-full bg-argila-400 text-[11px] font-bold text-white tnum" data-testid="precisa-total">
            <Contador valor={total} />
          </span>
        </div>
        <ul className="flex flex-wrap gap-2 lg:ml-2">
          {ativos.map((it, i) => {
            const Ic = it.icone;
            const on = aberto === it.chave;
            const e = entrada(i, { passo: 50, de: "left-3" });
            const cores = it.alerta
              ? on ? "border-red-300 bg-red-100 text-red-900" : "border-red-200 bg-red-50 text-red-800 hover:border-red-300"
              : on ? "border-amber-300 bg-amber-100 text-amber-900" : "border-amber-200 bg-amber-50 text-amber-900 hover:border-amber-300";
            return (
              <li key={it.chave} className={`flex max-w-full items-stretch rounded-full border transition-colors duration-200 ${cores} ${e.className}`} style={e.style}>
                <button type="button" onClick={() => setAberto(on ? null : it.chave)} aria-expanded={on} aria-controls={`pendencia-painel-${it.chave}`}
                  className="flex items-center gap-1.5 rounded-l-full pl-3 pr-2 py-1.5 text-[13px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                  data-testid={`pendencia-chip-${it.chave}`}>
                  <Ic className={`h-3.5 w-3.5 shrink-0 ${it.alerta ? "text-red-600" : "text-amber-600"}`} />
                  <span className="text-left sm:whitespace-nowrap">{it.texto}</span>
                  <span className={`grid place-items-center h-5 min-w-5 px-1.5 rounded-full text-[11px] font-bold text-white tnum ${it.alerta ? "bg-red-600" : "bg-amber-500"}`}>
                    {it.rotuloQtd || <Contador valor={it.qtd} />}
                  </span>
                  <ChevronDown className={`h-3.5 w-3.5 opacity-60 transition-transform duration-300 ${on ? "rotate-180" : ""}`} />
                </button>
                <Link href={it.href} title={it.abrir} aria-label={it.abrir} data-testid={`pendencia-link-${it.chave}`}
                  className="grid place-items-center rounded-r-full border-l border-black/5 pl-1.5 pr-2.5 opacity-70 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400">
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </li>
            );
          })}
        </ul>
      </div>

      {sel && (
        <div key={sel.chave} id={`pendencia-painel-${sel.chave}`} data-testid={`pendencia-painel-${sel.chave}`}
          className="mt-3 rounded-xl border bg-white p-3 animate-in fade-in slide-in-from-top-2 duration-300">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm text-neutro-700">{sel.explicacao || sel.texto}</p>
            <button type="button" onClick={() => setAberto(null)} aria-label="Fechar" className="rounded-md p-1 text-neutro-400 hover:bg-neutro-100 hover:text-neutro-700" data-testid="pendencia-fechar">
              <X className="h-4 w-4" />
            </button>
          </div>
          {sel.lista?.length > 0 && (
            <ul className="mt-2 divide-y">
              {sel.lista.slice(0, 6).map((l, i) => {
                const e = entrada(i, { passo: 35 });
                return (
                  <li key={l.id} className={`flex items-center gap-3 py-2 ${e.className}`} style={e.style}>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-neutro-800" title={l.titulo}>{l.titulo}</div>
                      {l.detalhe && <div className={`truncate text-xs ${sel.alerta ? "text-red-700" : "text-neutro-500"}`}>{l.detalhe}</div>}
                    </div>
                    {l.valor && <div className="text-sm font-semibold tnum text-neutro-900 shrink-0">{l.valor}</div>}
                  </li>
                );
              })}
            </ul>
          )}
          <div className="mt-2 flex items-center justify-between gap-3 border-t pt-2">
            <span className="text-xs text-neutro-500">{sel.lista?.length > 6 ? `+ ${sel.lista.length - 6} na lista completa` : sel.rodape || ""}</span>
            <Link href={sel.href} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline group" data-testid={`pendencia-abrir-${sel.chave}`}>
              {sel.abrir} <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
