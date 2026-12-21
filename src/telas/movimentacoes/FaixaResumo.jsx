import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Contador } from "@/components/Contador";
import { brl } from "@/lib/format";
import { MOLA } from "@/lib/movimento";
import { TIPOS, num } from "./tipos";

const inteiro = (n) => num(Math.round(n), 0);

/** Números do período + barra empilhada por tipo; clicar num pedaço (ou na legenda) filtra a lista. */
export function FaixaResumo({ resumo, total, tipo, onTipo }) {
  const [foco, setFoco] = useState(null);
  const r = resumo || {};
  const entradas = Object.values(r).filter((v) => v.valor > 0).reduce((a, v) => a + v.valor, 0);
  const saidas = Object.values(r).filter((v) => v.valor < 0).reduce((a, v) => a - v.valor, 0);
  const partes = TIPOS.filter((t) => r[t.valor]).map((t) => ({ ...t, ...r[t.valor], abs: Math.abs(r[t.valor].valor) }));
  const soma = partes.reduce((a, p) => a + p.abs, 0);
  const alternar = (v) => onTipo(tipo === v ? "" : v);
  const kpis = [
    ["Entradas no estoque", entradas, brl, "compras, devoluções e ajustes", "text-green-700", "mov-kpi-entradas"],
    ["Saídas do estoque", saidas, brl, "vendas, baixas e ajustes", "text-neutro-900", "mov-kpi-saidas"],
    ["Operações", total || 0, inteiro, "no período", "text-neutro-900", "mov-kpi-operacoes"],
    ["Vendas que deram baixa", r.baixa_venda?.qtd || 0, inteiro, `${brl(Math.abs(r.baixa_venda?.valor || 0))} de custo`, "text-neutro-900", "mov-kpi-vendas"],
  ];
  const sel = foco && partes.find((p) => p.valor === foco);
  return (
    <Card className="shadow-none rounded-2xl p-4 space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-500" data-testid="mov-faixa">
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        {kpis.map(([t, v, f, d, c, id]) => (
          <div key={t} className="min-w-0">
            <div className="text-xs font-medium text-neutro-500 uppercase tracking-wide leading-tight">{t}</div>
            <div className={`mt-1 text-lg sm:text-xl font-semibold ${c}`} data-testid={id}><Contador valor={v} formato={f} /></div>
            <div className="text-xs text-neutro-500 truncate">{d}</div>
          </div>
        ))}
      </div>

      {soma > 0 && (
        <div className="relative">
          <div className="flex h-3.5 w-full gap-0.5" role="group" aria-label="Valor movimentado por tipo">
            {partes.map((p) => {
              const apagado = tipo && tipo !== p.valor;
              return (
                <button key={p.valor} type="button" onClick={() => alternar(p.valor)} data-testid={`mov-faixa-${p.valor}`}
                  onMouseEnter={() => setFoco(p.valor)} onMouseLeave={() => setFoco(null)} onFocus={() => setFoco(p.valor)} onBlur={() => setFoco(null)}
                  aria-label={`${p.nome}: ${brl(p.abs)} em ${p.qtd} operações. Clique para filtrar.`} aria-pressed={tipo === p.valor}
                  className={`h-full min-w-[6px] rounded-[4px] transition-all duration-500 hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-brand-400 ${apagado ? "opacity-25" : ""} ${tipo === p.valor ? "scale-y-125" : ""}`}
                  style={{ flexGrow: p.abs, flexBasis: 0, background: p.cor, transitionTimingFunction: MOLA }} />
              );
            })}
          </div>
          {sel && (
            <div className="pointer-events-none absolute left-0 top-5 z-10 rounded-md border bg-white px-3 py-2 text-xs shadow-md animate-in fade-in zoom-in-95 duration-150">
              <div className="font-semibold text-neutro-900">{sel.nome}</div>
              <div className="tnum text-neutro-600">{brl(sel.abs)} · {num(sel.qtd, 0)} {sel.qtd === 1 ? "operação" : "operações"} · {Math.round((sel.abs / soma) * 100)}%</div>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-1.5" data-testid="mov-filtro-tipo">
        <button type="button" onClick={() => onTipo("")} data-testid="mov-tipo-todas"
          className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${!tipo ? "bg-lateral text-white" : "bg-neutro-100 text-neutro-600 hover:bg-neutro-200"}`}>
          Todas <span className={`ml-1 tnum ${!tipo ? "text-white/70" : "text-neutro-400"}`}>{num(total || 0, 0)}</span>
        </button>
        {partes.map((p) => {
          const ativo = tipo === p.valor;
          return (
            <button key={p.valor} type="button" onClick={() => alternar(p.valor)} data-testid={`mov-tipo-${p.valor}`} aria-pressed={ativo}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset transition-colors ${ativo ? "bg-lateral text-white ring-lateral" : "bg-card text-neutro-700 ring-neutro-200 hover:bg-neutro-50"}`}>
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: p.cor }} />{p.nome}
              <span className={`tnum ${ativo ? "text-white/70" : "text-neutro-400"}`}>{num(p.qtd, 0)}</span>
            </button>
          );
        })}
      </div>
    </Card>
  );
}
