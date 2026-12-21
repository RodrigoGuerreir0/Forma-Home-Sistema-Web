import { useCallback, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Check, CornerDownLeft, PartyPopper, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SelectBusca } from "@/components/ui/select-busca";
import { Anel } from "@/components/Anel";
import { useApi, errMsg } from "@/lib/api";
import { criarCategoria } from "@/lib/categorias";
import { brl, dataBR } from "@/lib/format";
import { MOLA } from "@/lib/movimento";
import { mesBR } from "@/telas/financeiro/cartoes/util";
import { PAG, SEM, chaveDescricao, mapaSugestoes, maisUsadas } from "@/telas/financeiro/cartoes/categoriasUso";

const ehCampo = (el) => el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);

/**
 * Classificar em sequência: uma compra por vez. Teclas 1–9 escolhem as categorias mais usadas e já passam
 * para a próxima; Enter aceita a sugestão (ou pula); ← volta. Cada escolha grava na hora.
 */
export function ClassificarSequencia({ fila, todos, categorias, onClose }) {
  const api = useApi();
  const [i, setI] = useState(0);
  const [feitos, setFeitos] = useState({}); // id -> categoria escolhida
  const [direcao, setDirecao] = useState(1);
  const [piscar, setPiscar] = useState(null); // id da categoria que acabou de ser escolhida (realce)
  const alterou = useRef(false);

  const atalhos = useMemo(() => maisUsadas(todos, categorias, 9), [todos, categorias]);
  const sugestoes = useMemo(() => mapaSugestoes(todos), [todos]);
  const opcoes = useMemo(() => [[SEM, "Sem categoria"], [PAG, "Pagamento da fatura (não é despesa)"], ...(categorias || []).map((c) => [c.id, c.nome])], [categorias]);
  const nomeCat = (id) => (id === PAG ? "Pagamento da fatura" : (categorias || []).find((c) => c.id === id)?.nome || "Sem categoria");

  const total = fila.length;
  const fim = i >= total;
  const l = fim ? null : fila[i];
  const sug = l ? sugestoes[chaveDescricao(l.descricao)] : null;
  const escolhida = l ? feitos[l.id] : null;
  const qtdFeitos = Object.values(feitos).filter((v) => v && v !== SEM).length;

  const ir = useCallback((n) => { setDirecao(n >= i ? 1 : -1); setI(Math.max(0, Math.min(total, n))); }, [i, total]);

  const escolher = useCallback(async (cat) => {
    if (!l) return;
    const id = l.id;
    const antes = feitos[id];
    setFeitos((f) => ({ ...f, [id]: cat }));
    setPiscar(cat);
    setTimeout(() => setPiscar(null), 350);
    ir(i + 1);
    try {
      if (cat === PAG) await api("put", `/fin/cartoes/extrato/${id}`, { pagamento: true });
      else await api("put", `/fin/cartoes/extrato/${id}`, { categoria_id: cat === SEM ? null : cat, ...(l.pagamento ? { pagamento: false } : {}) });
      alterou.current = true;
    } catch (e) {
      toast.error(`${l.descricao}: ${errMsg(e)}`);
      setFeitos((f) => ({ ...f, [id]: antes }));
    }
  }, [api, l, feitos, i, ir]);

  const tecla = (e) => {
    if (ehCampo(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (fim) { if (e.key === "Enter") { e.preventDefault(); fechar(); } return; }
    if (/^[1-9]$/.test(e.key)) {
      const c = atalhos[Number(e.key) - 1];
      if (c) { e.preventDefault(); escolher(c.id); }
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (sug && !escolhida) escolher(sug);
      else ir(i + 1);
    } else if (e.key === "ArrowRight") { e.preventDefault(); ir(i + 1); }
    else if (e.key === "ArrowLeft" || e.key === "Backspace") { e.preventDefault(); ir(i - 1); }
    else if (e.key.toLowerCase() === "p") { e.preventDefault(); escolher(PAG); }
  };
  const fechar = () => onClose(alterou.current);

  return (
    <Dialog open onOpenChange={(o) => { if (!o) fechar(); }}>
      <DialogContent className="max-w-2xl max-h-[95vh] overflow-y-auto" onKeyDown={tecla} data-testid="classificar-dialog">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <Anel partes={[{ valor: qtdFeitos, cor: "stroke-green-500" }]} total={total} tamanho="h-11 w-11" espessura={4} rotulo={`${qtdFeitos} de ${total} classificadas`}>
              <span className="text-[11px] font-bold tnum text-neutro-700">{Math.min(i + 1, total)}</span>
            </Anel>
            <div className="min-w-0">
              <DialogTitle>Classificar em sequência</DialogTitle>
              <DialogDescription>
                <span className="tnum" data-testid="classificar-progresso">{Math.min(i + 1, total)} de {total}</span> · teclas <b>1–9</b> escolhem, <b>Enter</b> aceita a sugestão ou pula, <b>←</b> volta.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* barra de progresso */}
        <div className="h-1 rounded-full bg-neutro-100 overflow-hidden">
          <div className="h-full rounded-full bg-green-500 transition-all duration-500" style={{ width: `${total ? (Math.min(i, total) / total) * 100 : 0}%`, transitionTimingFunction: MOLA }} />
        </div>

        {fim ? (
          <div className="flex flex-col items-center gap-3 py-10 text-center animate-in fade-in zoom-in-95 duration-500" data-testid="classificar-fim">
            <span className="grid place-items-center h-16 w-16 rounded-2xl bg-green-100 text-green-700 animate-in zoom-in-50 spin-in-12 duration-500"><PartyPopper className="h-8 w-8" /></span>
            <div>
              <p className="text-lg font-semibold text-neutro-900">Fila zerada</p>
              <p className="text-sm text-neutro-500"><span className="tnum">{qtdFeitos}</span> de <span className="tnum">{total}</span> compra(s) classificada(s) agora.</p>
            </div>
            <div className="flex gap-2">
              {total > 0 && <Button variant="outline" onClick={() => ir(0)} data-testid="classificar-revisar"><ArrowLeft className="h-4 w-4" />Revisar</Button>}
              <Button onClick={fechar} data-testid="classificar-fechar"><Check className="h-4 w-4" />Concluir</Button>
            </div>
          </div>
        ) : (
          <>
            {/* a compra da vez */}
            <div key={l.id} className={`rounded-2xl border bg-neutro-50/70 p-4 sm:p-5 animate-in fade-in duration-300 ${direcao > 0 ? "slide-in-from-right-4" : "slide-in-from-left-3"}`}
              data-testid="classificar-compra" data-id={l.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs text-neutro-500 tnum">{dataBR(l.data)}{l.fatura ? ` · fatura ${mesBR(l.fatura)}` : ""}</div>
                  <div className="mt-0.5 text-lg font-semibold text-neutro-900 break-words leading-snug">{l.descricao}</div>
                  {l.observacao && <div className="text-xs text-neutro-500">{l.observacao}</div>}
                </div>
                <div className={`text-2xl font-bold tnum ${l.valor < 0 ? "text-neutro-900" : "text-green-700"}`}>{l.valor < 0 ? brl(-l.valor) : `+ ${brl(l.valor)}`}</div>
              </div>
              <div className="mt-3 min-h-6 text-sm">
                {escolhida ? (
                  <span key={escolhida} className="inline-flex items-center gap-1.5 rounded-full bg-green-100 px-2.5 py-0.5 font-medium text-green-800 animate-in zoom-in-95 duration-300"><Check className="h-3.5 w-3.5" />{nomeCat(escolhida)}</span>
                ) : sug ? (
                  <button type="button" onClick={() => escolher(sug)} data-testid="classificar-sugestao"
                    className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-0.5 font-medium text-brand-800 ring-1 ring-brand-200 hover:bg-brand-100">
                    <Sparkles className="h-3.5 w-3.5" />Sugestão: {nomeCat(sug)}<kbd className="ml-1 inline-flex items-center gap-0.5 rounded bg-white px-1 text-[10px] text-brand-700 ring-1 ring-brand-200"><CornerDownLeft className="h-3 w-3" />Enter</kbd>
                  </button>
                ) : <span className="text-neutro-400">Sem sugestão: escolha abaixo.</span>}
              </div>
            </div>

            {/* atalhos 1–9 */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2" data-testid="classificar-atalhos">
              {atalhos.map((c, k) => {
                const ativo = escolhida === c.id;
                const sugerida = !escolhida && sug === c.id;
                return (
                  <button key={c.id} type="button" onClick={() => escolher(c.id)} data-testid={`classificar-tecla-${k + 1}`}
                    className={`group flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-sm transition-all duration-200 active:scale-[.97]
                      ${ativo ? "border-green-300 bg-green-50 text-green-900" : sugerida ? "border-brand-300 bg-brand-50 text-brand-900" : "bg-white hover:border-brand-300 hover:bg-brand-50/50"}
                      ${piscar === c.id ? "scale-[1.03] shadow-md" : ""}`}
                    style={{ transitionTimingFunction: MOLA }}>
                    <kbd className={`grid place-items-center h-6 w-6 shrink-0 rounded-md text-xs font-bold tnum ${ativo ? "bg-green-600 text-white" : sugerida ? "bg-brand-600 text-white" : "bg-neutro-100 text-neutro-600 group-hover:bg-brand-100"}`}>{k + 1}</kbd>
                    <span className="min-w-0 flex-1 truncate leading-tight" title={c.nome}>{c.nome}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <div className="flex-1 min-w-0">
                <SelectBusca onCriar={criarCategoria} value={escolhida || SEM} onChange={escolher} opcoes={opcoes} busca="Pesquisar classificação..." quebrar
                  placeholder="Outra categoria" className="bg-white" testid="classificar-outra" />
              </div>
              <Button variant="outline" size="sm" onClick={() => escolher(PAG)} title="Tecla P" data-testid="classificar-pagamento">Pagamento da fatura <kbd className="ml-1 text-[10px] text-neutro-500">P</kbd></Button>
            </div>

            <div className="flex items-center justify-between gap-2 border-t pt-3">
              <Button variant="ghost" size="sm" onClick={() => ir(i - 1)} disabled={i === 0} data-testid="classificar-voltar"><ArrowLeft className="h-4 w-4" />Voltar</Button>
              <span className="text-xs text-neutro-500 tnum">{qtdFeitos} classificada(s)</span>
              <Button variant="ghost" size="sm" onClick={() => ir(i + 1)} data-testid="classificar-pular">Pular<ArrowRight className="h-4 w-4" /></Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
