"use client";
import { X } from "lucide-react";
import { Contador } from "@/components/Contador";
import { brlCurto } from "@/components/graficos";
import { brl } from "@/lib/format";
import { entrada } from "@/lib/movimento";

const BARRAS = 10;

/** Faixas de CMV (de 0 até o maior) com quantos produtos caem em cada uma. */
export function faixasCmv(produtos) {
  const valores = produtos.filter((p) => p.ficha.length && p.cmv_unitario > 0).map((p) => p.cmv_unitario);
  if (!valores.length) return [];
  const max = Math.max(...valores);
  const passo = max / BARRAS;
  return Array.from({ length: BARRAS }, (_, i) => {
    const de = i * passo, ate = i === BARRAS - 1 ? Infinity : (i + 1) * passo;
    return { i, de, ate, rotuloAte: (i + 1) * passo, n: valores.filter((v) => v >= de && v < ate).length };
  });
}

/**
 * Números do topo que também são filtros: clicar em "Sem ficha" ou "Sem SKU" filtra a lista (clicar de novo volta a todos).
 * O mini histograma do CMV filtra pela faixa clicada, para achar os mais caros.
 */
export function KpisProdutos({ produtos, skusDe, filtro, onFiltro, faixa, onFaixa }) {
  const total = produtos.length;
  const comFicha = produtos.filter((p) => p.ficha.length);
  const semFicha = total - comFicha.length;
  const semSku = produtos.filter((p) => !skusDe(p.id).length).length;
  const cmvMedio = comFicha.length ? comFicha.reduce((a, p) => a + p.cmv_unitario, 0) / comFicha.length : 0;
  const faixas = faixasCmv(produtos);
  const maxN = Math.max(1, ...faixas.map((f) => f.n));
  const cartoes = [
    { id: "todos", t: "Produtos", v: total },
    { id: "com_ficha", t: "Com ficha técnica", v: comFicha.length },
    { id: "sem_ficha", t: "Sem ficha técnica", v: semFicha, alerta: semFicha > 0 },
    { id: "sem_sku", t: "Sem SKU ligado", v: semSku, alerta: semSku > 0 },
  ];
  return (
    <div className="grid gap-3 grid-cols-2 lg:grid-cols-6 mb-5">
      {cartoes.map((c, i) => {
        const ativo = filtro === c.id;
        const e = entrada(i, { passo: 50 });
        return (
          <button key={c.id} type="button" aria-pressed={ativo} onClick={() => onFiltro(ativo && c.id !== "todos" ? "todos" : c.id)} data-testid={`kpi-${c.id}`}
            className={`group relative overflow-hidden rounded-2xl border px-4 py-3 text-left transition-all duration-300 ${e.className}
              ${ativo ? "border-brand-300 bg-brand-50/60 ring-1 ring-brand-200 shadow-sm" : "bg-card hover:-translate-y-0.5 hover:border-neutro-300 hover:shadow-md"}`}
            style={e.style}>
            <span className={`absolute left-0 top-3 bottom-3 w-1 rounded-r-full bg-brand-600 transition-transform duration-300 ${ativo ? "scale-y-100" : "scale-y-0"}`} />
            <div className="text-xs font-medium text-neutro-500 uppercase tracking-wide">{c.t}</div>
            <div className={`mt-1 text-xl font-semibold ${c.alerta ? "text-amber-700" : "text-neutro-900"}`}><Contador valor={c.v} /></div>
            {c.id !== "todos" && <div className={`text-[11px] transition-opacity ${ativo ? "text-brand-700 opacity-100" : "text-neutro-400 opacity-0 group-hover:opacity-100"}`}>{ativo ? "Filtrando · clique para limpar" : "Clique para filtrar"}</div>}
          </button>
        );
      })}

      <div className={`col-span-2 rounded-2xl border bg-card px-4 py-3 ${entrada(4, { passo: 50 }).className}`} style={entrada(4, { passo: 50 }).style} data-testid="histograma-cmv">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-neutro-500 uppercase tracking-wide">CMV por unidade</div>
            <div className="mt-1 text-xl font-semibold text-neutro-900"><Contador valor={cmvMedio} formato={brl} /> <span className="text-xs font-normal text-neutro-500">média</span></div>
          </div>
          {faixa && (
            <button type="button" onClick={() => onFaixa(null)} className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-800 hover:bg-brand-100 animate-in fade-in zoom-in-95" data-testid="histograma-limpar">
              {brl(faixa.de)} a {brl(faixa.rotuloAte)}<X className="h-3 w-3" />
            </button>
          )}
        </div>
        {faixas.length > 0 ? (
          <>
            <div className="mt-2 flex h-10 items-end gap-1" role="group" aria-label="Produtos por faixa de CMV">
              {faixas.map((f) => {
                const ativo = faixa?.i === f.i;
                return (
                  <button key={f.i} type="button" disabled={!f.n} onClick={() => onFaixa(ativo ? null : f)} data-testid={`histograma-faixa-${f.i}`}
                    title={`${brl(f.de)} a ${brl(f.rotuloAte)}: ${f.n} produto(s)`}
                    className="group/b flex h-full flex-1 items-end disabled:cursor-default">
                    <span className={`w-full rounded-t-sm transition-all duration-500 ${ativo ? "bg-brand-600" : faixa ? "bg-brand-100 group-hover/b:bg-brand-300" : "bg-brand-200 group-hover/b:bg-brand-400"}`}
                      style={{ height: `${f.n ? Math.max(8, (f.n / maxN) * 100) : 3}%`, transitionDelay: `${f.i * 30}ms` }} />
                  </button>
                );
              })}
            </div>
            <div className="mt-1 flex justify-between text-[10px] text-neutro-400 tnum"><span>R$ 0</span><span>{brlCurto(faixas[faixas.length - 1].rotuloAte)}</span></div>
          </>
        ) : <p className="mt-2 text-xs text-neutro-400">Nenhum produto com ficha técnica ainda.</p>}
      </div>
    </div>
  );
}
