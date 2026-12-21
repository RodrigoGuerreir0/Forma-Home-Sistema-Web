import { useCallback, useEffect, useRef } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ChevronUp, ChevronDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { brl, dataBR } from "@/lib/format";
import { LancamentoCorpo } from "@/telas/financeiro/LancamentoDialog";
import { CategoriaLanc } from "@/telas/financeiro/lancamentos/LinhaLancamento";
import { identificado } from "@/telas/financeiro/lancamentos/filtros";

// tecla vinda de campo de texto ou lista aberta: não é navegação
const ehCampo = (el) => !!el?.closest?.("input, textarea, select, [contenteditable='true'], [role='listbox'], [role='option'], [role='menu'], [role='combobox']");

/**
 * Painel lateral de detalhes, no lugar da janela: a lista continua clicável atrás
 * e ↑/↓ (ou K/J) passam para o lançamento anterior/seguinte sem fechar.
 */
export function PainelLancamento({ lanc, posicao, total, categorias, contasAplic, onCategoria, onAplicar, onDesfazer, onNavegar, onClose, onSaved, onAnexos }) {
  const sujo = useRef(false);
  const marcarSujo = useCallback((v) => { sujo.current = v; }, []);
  const podeSair = () => !sujo.current || window.confirm("Há alterações não salvas neste lançamento. Descartar?");
  const ir = (d) => { if (podeSair()) { sujo.current = false; onNavegar(d); } };
  const fechar = () => { if (podeSair()) { sujo.current = false; onClose(); } };
  const irRef = useRef(ir);
  irRef.current = ir;
  const fecharRef = useRef(fechar);
  fecharRef.current = fechar;

  useEffect(() => {
    const tecla = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || ehCampo(e.target)) return;
      if (e.key === "ArrowDown" || e.key === "j") { e.preventDefault(); irRef.current(1); }
      else if (e.key === "ArrowUp" || e.key === "k") { e.preventDefault(); irRef.current(-1); }
      else if (e.key === "Escape" && !document.querySelector("[role='dialog'][data-state='open']:not([data-painel-lanc])")) { fecharRef.current(); }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);

  // remonta o corpo quando o lançamento muda ou volta salvo da API (o rascunho recomeça do que está gravado)
  const chave = `${lanc.id}|${lanc.observacao || ""}|${JSON.stringify(lanc.vinculos)}|${(lanc.docs_fiscais || []).map((d) => `${d.doc_id}:${d.valor_ligado}`).join(",")}`;
  const ok = identificado(lanc);
  return (
    <DialogPrimitive.Root open modal={false} onOpenChange={(o) => { if (!o) fechar(); }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content data-painel-lanc="" data-testid="lancamento-painel"
          onInteractOutside={(e) => e.preventDefault()} onEscapeKeyDown={(e) => e.preventDefault()} onOpenAutoFocus={(e) => e.preventDefault()}
          className="fixed inset-y-0 right-0 z-40 flex w-full flex-col border-l bg-background shadow-2xl sm:max-w-[520px] data-[state=open]:animate-in data-[state=open]:slide-in-from-right data-[state=open]:duration-500">
          <div className="flex items-center gap-2 border-b px-4 py-3">
            <div className="flex items-center rounded-lg border">
              <Button variant="ghost" size="icon" className="h-8 w-8 rounded-r-none" onClick={() => ir(-1)} disabled={posicao <= 0} title="Anterior (↑)" data-testid="painel-anterior"><ChevronUp className="h-4 w-4" /></Button>
              <Button variant="ghost" size="icon" className="h-8 w-8 rounded-l-none border-l" onClick={() => ir(1)} disabled={posicao < 0 || posicao >= total - 1} title="Próximo (↓)" data-testid="painel-proximo"><ChevronDown className="h-4 w-4" /></Button>
            </div>
            <span className="text-xs text-neutro-500 tnum" data-testid="painel-posicao">{posicao >= 0 ? `${posicao + 1} de ${total}` : "fora da lista"}</span>
            <DialogPrimitive.Title className="sr-only">Detalhes do lançamento</DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">Use as setas para cima e para baixo para passar de lançamento.</DialogPrimitive.Description>
            <Button variant="ghost" size="icon" className="ml-auto h-8 w-8" onClick={fechar} title="Fechar (Esc)" data-testid="painel-fechar"><X className="h-4 w-4" /></Button>
          </div>
          <div className="flex-1 overflow-y-auto px-4 py-4">
            <div key={lanc.id} className="animate-in fade-in slide-in-from-bottom-2 duration-300">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs text-neutro-500 tnum">{dataBR(lanc.data)} · {lanc.conta_nome}</div>
                  <div className="mt-0.5 text-base font-semibold leading-snug text-neutro-900 break-words" data-testid="painel-descricao">{lanc.descricao}</div>
                </div>
                <div className={`shrink-0 text-lg font-bold tnum ${lanc.valor < 0 ? "text-red-700" : "text-green-700"}`}>{brl(lanc.valor)}</div>
              </div>
              <div className="mt-3 space-y-1.5">
                <Label className="text-xs text-neutro-600 flex items-center gap-1.5">
                  Categoria
                  <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${ok ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-800"}`}>{ok ? "identificado" : "pendente"}</span>
                </Label>
                <CategoriaLanc l={lanc} categorias={categorias} contasAplic={contasAplic} onCategoria={onCategoria} onAplicar={onAplicar} onDesfazer={onDesfazer} />
              </div>
              <div className="mt-4 border-t pt-4">
                <LancamentoCorpo key={chave} lanc={lanc} rotuloFechar="Fechar" onClose={fechar} onAnexos={onAnexos} onSujo={marcarSujo}
                  onSaved={(r) => { sujo.current = false; onSaved(r || {}); }} />
              </div>
            </div>
          </div>
          <div className="hidden sm:block border-t px-4 py-2 text-[11px] text-neutro-500">
            <kbd className="rounded border bg-neutro-50 px-1">↑</kbd> <kbd className="rounded border bg-neutro-50 px-1">↓</kbd> passa de lançamento · <kbd className="rounded border bg-neutro-50 px-1">Esc</kbd> fecha
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
