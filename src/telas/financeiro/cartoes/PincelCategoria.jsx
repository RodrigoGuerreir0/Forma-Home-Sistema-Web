import { Paintbrush, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SelectBusca } from "@/components/ui/select-busca";
import { criarCategoria } from "@/lib/categorias";
import { PAG, SEM } from "@/telas/financeiro/cartoes/categoriasUso";

/**
 * Painel do pincel de categoria (o mesmo gesto da tela de Usuários): escolhe a categoria e clica ou arrasta sobre as compras.
 * As mudanças ficam em rascunho até salvar na barra flutuante.
 */
export function PincelCategoria({ valor, onChange, atalhos, opcoes, onFechar }) {
  return (
    <div className="rounded-2xl border border-brand-200 bg-brand-50/60 p-3 sm:p-4 space-y-3 animate-in fade-in slide-in-from-top-2 duration-300" data-testid="pincel-categoria">
      <div className="flex items-start gap-3">
        <span className="grid place-items-center h-9 w-9 shrink-0 rounded-xl bg-brand-600 text-white shadow-sm shadow-brand-600/30 animate-in zoom-in-50 spin-in-12 duration-500"><Paintbrush className="h-4 w-4" /></span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-neutro-900">Pincel de categoria</p>
          <p className="text-xs text-neutro-600">Escolha a categoria e <b>clique</b> ou <b>arraste</b> sobre as compras. Passar de novo numa compra já pintada devolve a categoria de antes.</p>
        </div>
        <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={onFechar} aria-label="Desligar o pincel" data-testid="pincel-fechar"><X className="h-4 w-4" /></Button>
      </div>
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Categoria do pincel">
        {atalhos.map((c) => {
          const ativo = valor === c.id;
          return (
            <button key={c.id} type="button" role="radio" aria-checked={ativo} onClick={() => onChange(c.id)} data-testid={`pincel-cat-${c.id}`}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-all duration-200 active:scale-95
                ${ativo ? "bg-brand-600 border-brand-600 text-white shadow-sm shadow-brand-600/30" : "bg-white text-neutro-700 hover:border-brand-300"}`}>
              {c.nome}
            </button>
          );
        })}
        <button type="button" role="radio" aria-checked={valor === PAG} onClick={() => onChange(PAG)} data-testid="pincel-cat-pagamento"
          className={`rounded-full border px-3 py-1 text-xs font-medium transition-all duration-200 active:scale-95 ${valor === PAG ? "bg-neutro-800 border-neutro-800 text-white" : "bg-white text-neutro-600 hover:border-neutro-400"}`}>
          Pagamento da fatura
        </button>
        <button type="button" role="radio" aria-checked={valor === SEM} onClick={() => onChange(SEM)} data-testid="pincel-cat-sem"
          className={`rounded-full border border-dashed px-3 py-1 text-xs font-medium transition-all duration-200 active:scale-95 ${valor === SEM ? "bg-amber-500 border-amber-500 text-white" : "bg-white text-neutro-500 hover:border-amber-400"}`}>
          Sem categoria
        </button>
      </div>
      <div className="sm:max-w-sm">
        <SelectBusca onCriar={criarCategoria} value={valor} onChange={onChange} opcoes={opcoes} busca="Pesquisar classificação..." quebrar className="bg-white" testid="pincel-outra" />
      </div>
    </div>
  );
}
