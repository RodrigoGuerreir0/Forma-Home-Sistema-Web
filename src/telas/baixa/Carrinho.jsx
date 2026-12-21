import { X, ShoppingBasket, AlertTriangle, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Contador } from "@/components/Contador";
import { brl, dataBR } from "@/lib/format";
import { MOLA } from "@/lib/movimento";

const COR_MOTIVO = {
  venda: "bg-brand-50 text-brand-800 ring-brand-200", perda: "bg-red-50 text-red-800 ring-red-200",
  uso_interno: "bg-neutro-100 text-neutro-700 ring-neutro-200", ajuste: "bg-amber-50 text-amber-800 ring-amber-200",
  devolucao_fornecedor: "bg-argila-50 text-argila-800 ring-argila-200",
};

/** Lista de baixas a registrar juntas (o "carrinho"), com progresso enquanto grava. */
export function Carrinho({ itens, onRemover, progresso }) {
  if (!itens.length && !progresso) return null;
  const total = itens.reduce((s, i) => s + i.custo, 0);
  const pct = progresso ? (progresso.feitos / Math.max(1, progresso.total)) * 100 : 0;
  return (
    <Card className="shadow-none rounded-2xl animate-in fade-in slide-in-from-bottom-2 duration-500" data-testid="baixa-carrinho">
      <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base flex items-center gap-2">
          <ShoppingBasket className="h-4 w-4 text-neutro-500" />Lista de baixas
          <span key={itens.length} className="grid place-items-center h-6 min-w-6 px-1.5 rounded-full bg-argila-400 text-xs font-bold text-white animate-in zoom-in-50 duration-300 tnum" data-testid="baixa-carrinho-n">{itens.length}</span>
        </CardTitle>
        <span className="text-sm tnum text-neutro-600">≈ <Contador valor={total} formato={brl} /></span>
      </CardHeader>
      <CardContent className="space-y-2">
        {progresso && (
          <div data-testid="baixa-progresso">
            <div className="flex items-center justify-between text-xs text-neutro-600 mb-1">
              <span className="flex items-center gap-1.5"><Loader2 className="h-3.5 w-3.5 animate-spin" />Registrando {progresso.feitos + 1 > progresso.total ? progresso.total : progresso.feitos + 1} de {progresso.total}…</span>
              <span className="tnum">{Math.round(pct)}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-neutro-100 overflow-hidden">
              <div className="h-full rounded-full bg-brand-600 transition-[width] duration-300" style={{ width: `${pct}%`, transitionTimingFunction: MOLA }} />
            </div>
          </div>
        )}
        <ul className="space-y-1.5">
          {itens.map((it) => (
            <li key={it.chave} data-testid={`baixa-carrinho-item-${it.chave}`}
              className={`rounded-xl border px-3 py-2 animate-in fade-in slide-in-from-right-4 duration-300 ${it.erro ? "border-red-200 bg-red-50" : "bg-card"}`}>
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-neutro-800 truncate" title={it.nome}>{it.qtdTexto} · {it.nome}</div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-neutro-500">
                    <span className={`rounded-full px-2 py-0.5 font-medium ring-1 ring-inset ${COR_MOTIVO[it.motivo] || COR_MOTIVO.uso_interno}`}>{it.motivoNome}</span>
                    <span className="tnum">{dataBR(it.data)}</span>
                    <span className="tnum">≈ {brl(it.custo)}</span>
                  </div>
                </div>
                {!progresso && (
                  <Button type="button" variant="ghost" size="icon" className="h-7 w-7 shrink-0 text-neutro-400 hover:text-red-600" title="Tirar da lista"
                    onClick={() => onRemover(it.chave)} data-testid={`baixa-carrinho-remover-${it.chave}`}><X className="h-4 w-4" /></Button>
                )}
              </div>
              {it.erro && (
                <p className="mt-1.5 flex gap-1.5 text-xs text-red-700" data-testid={`baixa-carrinho-erro-${it.chave}`}>
                  <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />{it.erro}
                </p>
              )}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
