import { Pause, Play, Repeat, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useEdicao } from "@/lib/edicao";
import { brl, dataBR } from "@/lib/format";
import { entrada, MOLA } from "@/lib/movimento";
import { PERIODO, useAcaoRecorrencia } from "@/telas/financeiro/contas/Recorrencias";

/**
 * Recorrências à vista: uma ficha por conta fixa (aluguel, energia...) com pausar/retomar num toque.
 * Encerrar e o resto ficam em "Gerenciar".
 */
export function RecorrenciasFichas({ recs, onMudou, onGerenciar }) {
  const podeEditar = useEdicao();
  const { agir, ocupado, confirmacao } = useAcaoRecorrencia(onMudou);
  if (!recs) return <div className="flex gap-2 overflow-hidden" aria-hidden>{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[74px] w-[200px] shrink-0 rounded-xl" />)}</div>;
  if (!recs.length) return null;
  const ativas = recs.filter((r) => r.status === "ativa").length;
  return (
    <section className="space-y-2" data-testid="recorrencias-fichas">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-neutro-900"><Repeat className="h-4 w-4 text-brand-600" />Contas fixas
          <span className="text-xs font-normal text-neutro-500">· {ativas} ativa(s){recs.length > ativas ? `, ${recs.length - ativas} pausada(s)` : ""}</span></h3>
        <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={onGerenciar} data-testid="recorrencias-gerenciar"><Settings2 className="h-3.5 w-3.5" />Gerenciar</Button>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 snap-x">
        {recs.map((r, i) => {
          const pausada = r.status === "pausada";
          const a = entrada(i, { de: "right-4", passo: 35 });
          return (
            <div key={r.id} data-testid={`recorrencia-ficha-${r.id}`} data-status={r.status}
              className={`snap-start shrink-0 w-[210px] rounded-xl border px-3 py-2.5 transition-all duration-500 ${pausada ? "bg-neutro-50 border-dashed opacity-70" : "bg-white hover:border-brand-200 hover:shadow-sm"} ${a.className}`}
              style={{ ...a.style, transitionTimingFunction: MOLA }}>
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <div className={`text-sm font-medium truncate ${pausada ? "text-neutro-500 line-through decoration-neutro-300" : "text-neutro-900"}`} title={r.descricao}>{r.descricao}</div>
                  <div className="text-xs text-neutro-500 truncate">{PERIODO[r.periodicidade]} · dia {r.dia}</div>
                </div>
                {podeEditar && (
                  <button type="button" disabled={ocupado === r.id} onClick={() => agir(r, pausada ? "retomar" : "pausar")} data-testid={`recorrencia-alternar-${r.id}`}
                    title={pausada ? "Retomar" : "Pausar"} aria-label={pausada ? `Retomar ${r.descricao}` : `Pausar ${r.descricao}`}
                    className={`grid place-items-center h-7 w-7 shrink-0 rounded-full transition-all duration-300 active:scale-90 disabled:opacity-50
                      ${pausada ? "bg-green-100 text-green-700 hover:bg-green-200" : "bg-neutro-100 text-neutro-600 hover:bg-amber-100 hover:text-amber-800"}`}>
                    <span key={r.status} className="animate-in zoom-in-50 spin-in-12 duration-300">{pausada ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}</span>
                  </button>
                )}
              </div>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <span className="tnum text-sm font-semibold text-neutro-900">{brl(r.valor_previsto)}{r.tipo_valor === "variavel" && <span className="ml-1 text-[10px] font-normal text-neutro-500">estim.</span>}</span>
                <span className="text-[11px] text-neutro-500 tnum">{pausada ? "pausada" : r.proximo_vencimento ? `próx. ${dataBR(r.proximo_vencimento).slice(0, 5)}` : "—"}</span>
              </div>
            </div>
          );
        })}
      </div>
      {confirmacao}
    </section>
  );
}
