"use client";
import { ChevronRight, FileText, FileCode2, PackageCheck, Download, Loader2, Square, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Contador } from "@/components/Contador";
import { SoEdicao } from "@/lib/edicao";
import { brl } from "@/lib/format";
import { entrada } from "@/lib/movimento";

export const ETAPAS = [
  { valor: "resumo", rotulo: "Só resumo", dica: "Falta pedir o XML completo", icone: FileText, cor: "text-amber-700", fundo: "bg-amber-50 border-amber-300", barra: "bg-amber-400", anel: "ring-amber-400" },
  { valor: "pronta", rotulo: "Prontas para estoque", dica: "XML completo, falta dar entrada", icone: FileCode2, cor: "text-brand-700", fundo: "bg-brand-50 border-brand-300", barra: "bg-brand-500", anel: "ring-brand-400" },
  { valor: "estoque", rotulo: "No estoque", dica: "Entrada feita", icone: PackageCheck, cor: "text-green-700", fundo: "bg-green-50 border-green-300", barra: "bg-green-500", anel: "ring-green-400" },
];

/**
 * Funil das NF-e: só resumo → XML completo → no estoque. Clicar numa etapa filtra a lista.
 * lote: { feitos, total, completos, pedidos, confirmar, erros } enquanto "Pedir todos os XMLs" está rodando.
 */
export function FunilNotas({ grupos, etapa, onEtapa, lote, onPedirTodos, onParar }) {
  const maior = Math.max(1, ...ETAPAS.map((e) => grupos[e.valor].n));
  return (
    <div className="grid gap-2 sm:grid-cols-3 mb-4" data-testid="fiscal-funil">
      {ETAPAS.map((e, i) => {
        const g = grupos[e.valor];
        const ativa = etapa === e.valor;
        const Ic = e.icone;
        const ent = entrada(i, { passo: 70, de: "bottom-2" });
        return (
          <div key={e.valor} className={`relative rounded-2xl border bg-card transition-all duration-300 ${ent.className} ${ativa ? `${e.fundo} ring-2 ${e.anel} shadow-sm` : "hover:border-neutro-300"}`} style={ent.style}>
            {i > 0 && <ChevronRight aria-hidden className="hidden sm:block absolute -left-[13px] top-6 h-5 w-5 rounded-full border bg-card p-0.5 text-neutro-400 z-10" />}
            <button type="button" onClick={() => onEtapa(ativa ? null : e.valor)} aria-pressed={ativa} data-testid={`fiscal-funil-${e.valor}`}
              className="w-full text-left p-3 rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400">
              <div className="flex items-center gap-2">
                <span className={`grid place-items-center h-8 w-8 rounded-xl bg-white border ${e.cor}`}><Ic className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-neutro-600">{e.rotulo}</div>
                  <div className="text-[11px] text-neutro-500 truncate">{e.dica}</div>
                </div>
                <Contador valor={g.n} className={`text-2xl font-bold ${e.cor}`} />
              </div>
              <div className="mt-2 h-1.5 rounded-full bg-neutro-100 overflow-hidden">
                <div className={`h-full rounded-full ${e.barra} transition-all duration-700 ease-out`} style={{ width: `${(g.n / maior) * 100}%` }} />
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px] text-neutro-500 tnum">
                <span>{brl(g.valor)}</span>
                {ativa && <span className="flex items-center gap-0.5 font-medium text-neutro-700 animate-in fade-in duration-300"><X className="h-3 w-3" />limpar filtro</span>}
              </div>
            </button>
            {e.valor === "resumo" && (g.n > 0 || lote) && (
              <SoEdicao>
                <div className="px-3 pb-3 -mt-1">
                  {lote ? <ProgressoLote lote={lote} onParar={onParar} />
                    : <Button size="sm" variant="outline" className="w-full border-amber-300 bg-white text-amber-800 hover:bg-amber-100" onClick={onPedirTodos} data-testid="fiscal-pedir-todos">
                        <Download className="h-4 w-4" />Pedir todos os XMLs ({g.n})
                      </Button>}
                </div>
              </SoEdicao>
            )}
          </div>
        );
      })}
    </div>
  );
}

function ProgressoLote({ lote, onParar }) {
  const p = lote.total ? (lote.feitos / lote.total) * 100 : 0;
  const fim = lote.feitos >= lote.total || lote.parado;
  return (
    <div className="space-y-1.5 animate-in fade-in slide-in-from-bottom-2 duration-300" data-testid="fiscal-lote" aria-live="polite">
      <div className="flex items-center gap-2 text-xs">
        {fim ? <PackageCheck className="h-4 w-4 text-green-600" /> : <Loader2 className="h-4 w-4 animate-spin text-amber-700" />}
        <span className="flex-1 font-medium text-neutro-700 tnum">{fim ? "Pronto" : "Pedindo"} {lote.feitos} de {lote.total}</span>
        {!fim && <Button size="sm" variant="ghost" className="h-6 px-2 text-xs" onClick={onParar} data-testid="fiscal-lote-parar"><Square className="h-3 w-3" />Parar</Button>}
      </div>
      <div className="h-2 rounded-full bg-neutro-100 overflow-hidden flex">
        <div className="h-full bg-green-500 transition-all duration-500" style={{ width: `${lote.total ? (lote.completos / lote.total) * 100 : 0}%` }} />
        <div className="h-full bg-brand-400 transition-all duration-500" style={{ width: `${lote.total ? (lote.pedidos / lote.total) * 100 : 0}%` }} />
        <div className="h-full bg-amber-400 transition-all duration-500" style={{ width: `${lote.total ? (lote.confirmar / lote.total) * 100 : 0}%` }} />
        <div className="h-full bg-red-400 transition-all duration-500" style={{ width: `${lote.total ? (lote.erros / lote.total) * 100 : 0}%` }} />
        <div className="sr-only">{Math.round(p)}%</div>
      </div>
      <div className="flex flex-wrap gap-x-3 text-[11px] text-neutro-500 tnum">
        {lote.completos > 0 && <span><b className="text-green-700">{lote.completos}</b> baixados</span>}
        {lote.pedidos > 0 && <span><b className="text-brand-700">{lote.pedidos}</b> pedidos</span>}
        {lote.confirmar > 0 && <span><b className="text-amber-700">{lote.confirmar}</b> antigas</span>}
        {lote.erros > 0 && <span><b className="text-red-700">{lote.erros}</b> com erro</span>}
      </div>
    </div>
  );
}
