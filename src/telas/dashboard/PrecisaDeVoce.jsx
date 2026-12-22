"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, ChevronUp } from "lucide-react";
import { Contador } from "@/components/Contador";
import { entrada } from "@/lib/movimento";
import { Painel } from "./comum";

const LIMITE = 4;

/**
 * "Precisa de você": lista no mesmo jeito da de Contas a pagar. Cada pendência é uma linha clicável
 * (ícone à esquerda, título, explicação curta, quantidade/valor à direita) que leva à tela onde se resolve.
 * Mostra no máximo 4; o resto vira "+N", que abre a lista inteira. Sem pendências: selo "Tudo em dia".
 * itens: [{ chave, texto, qtd, rotuloQtd?, valor?, icone, alerta, href, abrir, explicacao? }]
 */
export function PrecisaDeVoce({ itens }) {
  const [todas, setTodas] = useState(false);
  const ativos = itens.filter((i) => i.qtd);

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
  const visiveis = todas ? ativos : ativos.slice(0, LIMITE);
  const resto = ativos.slice(LIMITE);

  return (
    <Painel testid="precisa-de-voce" className="animate-in fade-in slide-in-from-top-2 duration-500"
      titulo="Precisa de você"
      subtitulo="Pendências nas áreas que você acompanha. Clique numa linha para resolver."
      selo={
        <span className="grid place-items-center h-5 min-w-5 px-1.5 rounded-full bg-argila-400 text-[11px] font-bold text-white tnum" data-testid="precisa-total"
          title={`${total} pendência${total === 1 ? "" : "s"}`}>
          <Contador valor={total} />
        </span>
      }>
      <ul className="grid lg:grid-cols-2 lg:gap-x-6 [&>li]:border-t [&>li:first-child]:border-t-0 lg:[&>li:nth-child(2)]:border-t-0" aria-label="Precisa de você">
        {visiveis.map((it, i) => <Linha key={it.chave} it={it} i={i} />)}
      </ul>
      {resto.length > 0 && (todas ? (
        <button type="button" onClick={() => setTodas(false)} data-testid="pendencias-menos"
          className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-neutro-500 hover:text-neutro-800">
          <ChevronUp className="h-4 w-4" /> Mostrar menos
        </button>
      ) : (
        <button type="button" onClick={() => setTodas(true)} data-testid="pendencias-mais"
          className="group mt-2 flex w-full items-center gap-3 rounded-xl border border-dashed border-neutro-300 px-3 py-2.5 text-left text-sm transition-colors hover:border-brand-400 hover:bg-brand-50/60 animate-in fade-in duration-500">
          <span className="grid h-9 w-12 shrink-0 place-items-center rounded-lg bg-neutro-100 text-sm font-bold tnum text-neutro-700 group-hover:bg-brand-100 group-hover:text-brand-800">+{resto.length}</span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-neutro-800">{resto.length === 1 ? "Mais 1 pendência" : `Mais ${resto.length} pendências`}</span>
            <span className="block truncate text-xs text-neutro-500">{resto.map((r) => r.texto).join(" · ")}</span>
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 rotate-90 text-neutro-400 transition-transform group-hover:text-brand-700" />
        </button>
      ))}
    </Painel>
  );
}

/** Uma pendência: a linha inteira leva à tela onde ela se resolve. */
function Linha({ it, i }) {
  const Ic = it.icone;
  const e = entrada(i, { passo: 40, limite: 10 });
  return (
    <li className={`min-w-0 ${e.className}`} style={e.style} data-testid={`pendencia-chip-${it.chave}`}>
      <Link href={it.href} title={it.abrir} data-testid={`pendencia-link-${it.chave}`}
        className="group -mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-neutro-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400">
        <span className={`grid h-9 w-12 shrink-0 place-items-center rounded-lg border ${it.alerta ? "border-red-200 bg-red-50 text-red-600" : "border-amber-200 bg-amber-50 text-amber-600"}`}>
          <Ic className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-neutro-800" title={it.texto}>{it.texto}</span>
          <span className={`block truncate text-xs ${it.alerta ? "text-red-700" : "text-neutro-500"}`} title={it.explicacao}>{it.explicacao || it.abrir}</span>
        </span>
        <span className="shrink-0 text-right">
          {it.valor ? (
            <>
              <span className="block text-sm font-semibold tnum text-neutro-900">{it.valor}</span>
              <span className="block text-[11px] text-neutro-500 tnum">{it.qtd} {it.qtd === 1 ? "item" : "itens"}</span>
            </>
          ) : (
            <span className={`inline-grid place-items-center h-6 min-w-6 px-2 rounded-full text-xs font-bold text-white tnum ${it.alerta ? "bg-red-600" : "bg-amber-500"}`}>
              {it.rotuloQtd || <Contador valor={it.qtd} />}
            </span>
          )}
        </span>
        <ArrowRight className="h-4 w-4 shrink-0 text-neutro-300 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-700" />
      </Link>
    </li>
  );
}
