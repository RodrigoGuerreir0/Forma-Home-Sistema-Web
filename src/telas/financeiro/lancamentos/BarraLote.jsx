import { useEffect, useState } from "react";
import { Check, X, ListChecks } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SelectBusca } from "@/components/ui/select-busca";
import { criarCategoria } from "@/lib/categorias";
import { brl } from "@/lib/format";
import { MOLA_SUAVE } from "@/lib/movimento";
import { APL } from "@/telas/financeiro/lancamentos/LinhaLancamento";

/**
 * Barra flutuante da seleção múltipla: escolhe a categoria e aplica em todos os marcados de uma vez.
 * Só aparece para quem edita (a tela nem mostra as caixas de seleção para quem só vê).
 */
export function BarraLote({ ids, soma, total, todosDaTela, categorias, contasAplic, aplicando, onAplicar, onAplicacao, onTodos, onLimpar }) {
  const n = ids.length;
  const visivel = n > 0;
  const [cat, setCat] = useState("");
  useEffect(() => { if (!visivel) setCat(""); }, [visivel]);
  const aplicar = () => {
    if (!cat) return;
    if (cat.startsWith(APL)) onAplicacao(cat.slice(APL.length));
    else onAplicar(cat);
  };
  return (
    <div className={`fixed bottom-5 left-1/2 z-40 w-[min(720px,calc(100%-2rem))] -translate-x-1/2 transition-all duration-500
      ${visivel ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-[140%] opacity-0"}`}
      style={{ transitionTimingFunction: MOLA_SUAVE }} data-testid="lanc-barra-lote" aria-hidden={!visivel}>
      <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-lateral px-3 py-2.5 text-white shadow-2xl shadow-lateral/40 ring-1 ring-white/10 sm:flex-nowrap sm:gap-3 sm:px-4">
        <span key={n} className="grid place-items-center h-8 min-w-8 px-2 rounded-full bg-argila-400 text-sm font-bold animate-in zoom-in-50 duration-300 tnum" data-testid="lanc-lote-qtd">{n}</span>
        <div className="min-w-0 flex-1 text-sm leading-tight">
          <div className="truncate text-white/90">{n === 1 ? "selecionado" : "selecionados"} · <span className={`tnum font-semibold ${soma < 0 ? "text-red-300" : "text-green-300"}`}>{brl(soma)}</span></div>
          {/* total = linhas da página visível; a seleção de outras páginas continua marcada */}
          {(todosDaTela === undefined ? n < total : !todosDaTela && total > 0) && (
            <button type="button" className="text-xs text-white/60 underline hover:text-white" onClick={onTodos} data-testid="lanc-lote-todos">
              <ListChecks className="inline h-3 w-3 mr-0.5" />Marcar os {total} da tela
            </button>
          )}
        </div>
        <div className="w-full sm:w-64 text-neutro-900 order-last sm:order-none">
          <SelectBusca value={cat} onChange={setCat} placeholder="Categoria para todos" busca="Pesquisar classificação..." onCriar={criarCategoria}
            opcoes={[...categorias.map((c) => [c.id, c.nome]), ...contasAplic.map((c) => [`${APL}${c.id}`, `Aplicação/resgate · ${c.nome}`])]}
            className="bg-white h-9" testid="lanc-lote-categoria" />
        </div>
        <Button type="button" size="sm" onClick={aplicar} disabled={!cat || aplicando} className="bg-white text-lateral hover:bg-white/90" data-testid="lanc-lote-aplicar">
          <Check className="h-4 w-4" />{aplicando ? "Aplicando..." : "Aplicar"}
        </Button>
        <Button type="button" variant="ghost" size="icon" onClick={onLimpar} className="h-8 w-8 text-white/70 hover:text-white hover:bg-white/10" title="Limpar seleção (Esc)" data-testid="lanc-lote-limpar">
          <X className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
