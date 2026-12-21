"use client";
import { ShoppingCart } from "lucide-react";
import { entrada } from "@/lib/movimento";
import { GRUPOS, ORDENS, grupoDe, nivel, qtdTexto } from "./comum";

/**
 * Fila de reposição: os insumos abaixo do mínimo (dos dois grupos), do mais vazio para o menos vazio,
 * com quanto falta para chegar ao mínimo. Clicar abre a gaveta do insumo.
 */
export function FilaReposicao({ insumos, atencao, filtrando, onAbrir, onSoCriticos }) {
  const criticos = insumos.filter((i) => nivel(i) === "critico").sort(ORDENS.nivel);
  if (!criticos.length) return null;
  return (
    <section className="mb-4 rounded-2xl border border-red-200 bg-gradient-to-br from-red-50 to-white p-3 animate-in fade-in slide-in-from-top-2 duration-500"
      data-testid="fila-reposicao" aria-label="Fila de reposição">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1 mb-2">
        <span className="grid place-items-center h-7 w-7 rounded-lg bg-red-500 text-white shadow-sm shadow-red-500/30"><ShoppingCart className="h-4 w-4" /></span>
        <span className="text-sm font-bold text-neutro-900">Repor agora</span>
        <span className="rounded-full bg-red-500 px-2 py-0.5 text-[11px] font-bold text-white tnum">{criticos.length}</span>
        {atencao > 0 && <span className="text-xs text-neutro-500">e {atencao} em atenção</span>}
        <button type="button" onClick={onSoCriticos} data-testid="fila-so-criticos"
          className="ml-auto text-xs font-semibold text-red-700 hover:text-red-900 hover:underline">
          {filtrando ? "Mostrar todos" : "Ver só estes na lista"}
        </button>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 snap-x">
        {criticos.map((i, k) => {
          const e = entrada(k, { passo: 50, limite: 12, de: "left-3" });
          const falta = i.estoque_minimo - i.estoque_atual;
          const pct = Math.max(0, Math.min(1, i.estoque_atual / i.estoque_minimo));
          return (
            <button key={i.id} type="button" onClick={() => onAbrir(i)} data-testid={`repor-${i.id}`}
              className={`group relative shrink-0 snap-start overflow-hidden rounded-xl border border-red-200 bg-white px-3 py-2 text-left
                transition-all duration-300 hover:-translate-y-0.5 hover:border-red-300 hover:shadow-md ${e.className}`} style={e.style}>
              <span className="block max-w-[200px] truncate text-sm font-semibold text-neutro-900">{i.nome}</span>
              <span className="block text-xs text-red-700 tnum" data-testid={`repor-falta-${i.id}`}>faltam {qtdTexto(i, falta)}</span>
              {grupoDe(i) !== "producao" && <span className="block text-[10px] uppercase tracking-wide text-neutro-400">{GRUPOS[grupoDe(i)].curto}</span>}
              {/* quanto do mínimo ainda tem */}
              <span aria-hidden className="absolute bottom-0 left-0 h-0.5 bg-red-400" style={{ width: `${pct * 100}%` }} />
            </button>
          );
        })}
      </div>
    </section>
  );
}
