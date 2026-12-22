"use client";
import Link from "next/link";
import { ArrowRight, CalendarCheck } from "lucide-react";
import { EstadoVazio } from "@/components/Estado";
import { brl } from "@/lib/format";
import { nomeMes } from "@/components/graficos";
import { entrada } from "@/lib/movimento";
import { diasAte, quando } from "./comum";

/** Lista de contas com o "calendário" do dia à esquerda (vermelho quando já venceu). */
export function ListaVencimentos({ itens, hoje, vazio }) {
  if (!itens.length) return vazio ? <EstadoVazio compacto icone={CalendarCheck} titulo={vazio} testid="vencimentos-vazio" /> : null;
  return (
    <ul className="divide-y">
      {itens.map((c, i) => {
        const n = diasAte(hoje, c.vencimento);
        const atrasada = n < 0;
        const e = entrada(i, { passo: 40, limite: 10 });
        return (
          <li key={c.id} className={`flex items-center gap-3 py-2.5 ${e.className}`} style={e.style}>
            <div className={`w-12 shrink-0 rounded-lg border text-center py-1 ${atrasada ? "border-red-200 bg-red-50" : n === 0 ? "border-amber-200 bg-amber-50" : "bg-neutro-50"}`}>
              <div className={`text-sm font-semibold tnum leading-tight ${atrasada ? "text-red-700" : "text-neutro-800"}`}>{c.vencimento.slice(8, 10)}</div>
              <div className="text-[10px] uppercase text-neutro-500 leading-tight">{nomeMes(c.vencimento.slice(0, 7)).slice(0, 3)}</div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-neutro-800 truncate" title={c.descricao}>{c.descricao}</div>
              <div className="text-xs text-neutro-500 truncate">
                {c.fornecedor ? `${c.fornecedor} · ` : ""}
                <span className={atrasada ? "text-red-700 font-medium" : ""}>{atrasada ? `venceu ${quando(n)}` : `vence ${quando(n)}`}</span>
              </div>
            </div>
            <div className="text-sm font-semibold tnum text-neutro-900 shrink-0">{brl(c.valor)}</div>
          </li>
        );
      })}
    </ul>
  );
}

/** "+N contas": a 5ª linha da lista; leva a Contas a pagar para ver o resto. */
export function MaisContas({ qtd, valor }) {
  return (
    <Link href="/financeiro/contas-pagar" data-testid="vencimentos-mais"
      className="group mt-2 flex items-center gap-3 rounded-xl border border-dashed border-neutro-300 px-3 py-2.5 text-sm transition-colors hover:border-brand-400 hover:bg-brand-50/60 animate-in fade-in duration-500">
      <span className="grid h-9 w-12 shrink-0 place-items-center rounded-lg bg-neutro-100 text-sm font-bold tnum text-neutro-700 group-hover:bg-brand-100 group-hover:text-brand-800">+{qtd}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-neutro-800">{qtd === 1 ? "Mais 1 conta" : `Mais ${qtd} contas`}</span>
        <span className="block text-xs text-neutro-500">{brl(valor)} · ver em Contas a pagar</span>
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-neutro-400 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-700" />
    </Link>
  );
}
