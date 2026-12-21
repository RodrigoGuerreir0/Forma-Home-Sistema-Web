import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Check, ChevronLeft, CornerDownLeft, Loader2, PartyPopper, SkipForward } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useApi, errMsg } from "@/lib/api";
import { brl, dataBR } from "@/lib/format";
import { MOLA } from "@/lib/movimento";
import { nomeMes } from "./comum";

const VIDAS = [2, 3, 5, 10, 15, 20, 25];
const numero = (t) => {
  const s = String(t ?? "").replace(/[R$\s]/g, "");
  if (!s) return 0;
  const n = s.includes(",") ? Number(s.replace(/\./g, "").replace(",", ".")) : Number(s);
  return Number.isFinite(n) ? n : 0;
};
const formDe = (b) => ({ descricao: b.descricao || "", conta: b.conta, vida: String(b.vida_util_anos || "").replace(".", ","), numero_patrimonio: b.numero_patrimonio || "", localizacao: b.localizacao || "" });

/**
 * Revisão dos bens identificados automaticamente, um cartão por vez: confere nome, tipo e vida útil
 * e "Confirmar e próximo" (Enter) grava e passa para o seguinte. Só para quem edita.
 */
export function RevisarFila({ bens, contas, origens, onClose }) {
  const api = useApi();
  const fila = useRef(bens).current; // a fila não muda enquanto está aberta
  const [i, setI] = useState(0);
  const [f, setF] = useState(() => (fila[0] ? formDe(fila[0]) : null));
  const [feitos, setFeitos] = useState(0);
  const [salvando, setSalvando] = useState(false);
  const nome = useRef(null);
  const bem = fila[i];
  const fim = i >= fila.length;

  useEffect(() => { if (bem) { setF(formDe(bem)); setTimeout(() => nome.current?.focus(), 30); } }, [i]); // eslint-disable-line react-hooks/exhaustive-deps

  const vida = numero(f?.vida);
  const residual = bem?.valor_residual || 0;
  const valido = !!bem && f.descricao.trim() && vida > 0 && vida <= 100 && residual < bem.valor;
  const mensal = valido ? (bem.valor - residual) / (vida * 12) : 0;
  const terminaEm = useMemo(() => {
    if (!bem || !vida) return "";
    const d = new Date(`${bem.data_aquisicao}T12:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() + Math.round(vida * 12));
    return d.toISOString().slice(0, 7);
  }, [bem, vida]);
  const padrao = contas.find((c) => c.codigo === f?.conta)?.vida;

  const confirmar = async () => {
    if (!valido || salvando) return;
    setSalvando(true);
    try {
      // o PUT substitui todos os campos: manda os que a fila não mostra como estão
      const body = {
        descricao: f.descricao.trim(), conta: f.conta, vida_util_anos: vida, valor_residual: residual,
        fornecedor: bem.fornecedor || "", nota_fiscal: bem.nota_fiscal || "", numero_patrimonio: f.numero_patrimonio.trim(), localizacao: f.localizacao.trim(),
        observacao: bem.observacao || "", contrapartida: bem.contrapartida || "abertura",
        ...(bem.origem === "manual" ? { valor: bem.valor, data_aquisicao: bem.data_aquisicao } : {}),
      };
      await api("put", `/contabil/imobilizado/${bem.id}`, body);
      setFeitos((n) => n + 1);
      setI(i + 1);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setSalvando(false);
    }
  };
  const tecla = (e) => {
    if (e.key !== "Enter" || e.shiftKey || fim) return;
    const t = e.target;
    if (t?.tagName === "BUTTON" || t?.tagName === "TEXTAREA") return;
    e.preventDefault();
    confirmar();
  };
  const trocarConta = (c) => setF({ ...f, conta: c.codigo, vida: String(c.vida || f.vida) });

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(feitos); }}>
      <DialogContent className="max-w-xl max-h-[92vh] overflow-y-auto" onKeyDown={tecla} data-testid="imob-fila">
        <DialogHeader>
          <DialogTitle>Revisar bens identificados</DialogTitle>
          <DialogDescription>Confira o nome, o tipo e a vida útil. <b>Enter</b> confirma e passa para o próximo.</DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-3">
          <div className="h-1.5 flex-1 rounded-full bg-neutro-100 overflow-hidden">
            <div className="h-full rounded-full bg-green-500 transition-[width] duration-500" style={{ width: `${(Math.min(i, fila.length) / Math.max(1, fila.length)) * 100}%`, transitionTimingFunction: MOLA }} />
          </div>
          <span className="text-xs text-neutro-500 tnum" data-testid="imob-fila-posicao">{fim ? fila.length : i + 1} de {fila.length}</span>
        </div>

        {fim ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center animate-in fade-in zoom-in-95 duration-500" data-testid="imob-fila-fim">
            <span className="grid place-items-center h-14 w-14 rounded-2xl bg-green-600 text-white shadow-lg shadow-green-600/30 motion-safe:animate-in motion-safe:spin-in-12 duration-700"><PartyPopper className="h-7 w-7" /></span>
            <p className="text-sm font-semibold text-neutro-900">{feitos} {feitos === 1 ? "bem revisado" : "bens revisados"}</p>
            <p className="text-sm text-neutro-500">{feitos < fila.length ? `${fila.length - feitos} ficaram para depois (pulados).` : "A fila está vazia."}</p>
            <Button onClick={() => onClose(feitos)} data-testid="imob-fila-fechar">Fechar</Button>
          </div>
        ) : (
          <div key={bem.id} className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-300" data-testid={`imob-fila-bem-${bem.id}`}>
            <div className="rounded-xl border bg-neutro-50 px-3 py-2 text-xs text-neutro-600">
              <span className="font-medium text-neutro-800">{origens[bem.origem]?.[0] || "Origem"}</span>
              {bem.origem_descricao ? <> · {bem.origem_descricao}</> : null} · {dataBR(bem.data_aquisicao)} · <b className="tnum text-neutro-900">{brl(bem.valor)}</b>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-neutro-600">Nome do bem</Label>
              <Input ref={nome} value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} data-testid="imob-fila-descricao" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-neutro-600">Tipo de bem</Label>
              <div className="flex flex-wrap gap-1.5">
                {contas.map((c) => (
                  <button key={c.codigo} type="button" onClick={() => trocarConta(c)} data-testid={`imob-fila-conta-${c.codigo}`}
                    className={`rounded-full border px-3 py-1 text-xs transition-colors ${f.conta === c.codigo ? "border-brand-600 bg-brand-600 text-white" : "bg-card text-neutro-700 hover:border-brand-300"}`}>
                    {c.nome}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-neutro-600">Vida útil (anos)</Label>
              <div className="flex flex-wrap items-center gap-1.5">
                {[...new Set([...VIDAS, padrao].filter(Boolean))].sort((a, b) => a - b).map((v) => (
                  <button key={v} type="button" onClick={() => setF({ ...f, vida: String(v) })} data-testid={`imob-fila-vida-${v}`}
                    className={`rounded-full border px-3 py-1 text-xs tnum transition-colors ${vida === v ? "border-brand-600 bg-brand-600 text-white" : "bg-card text-neutro-700 hover:border-brand-300"}`}>
                    {v}{v === padrao ? <span className={vida === v ? "text-white/80" : "text-neutro-400"}> · padrão</span> : null}
                  </button>
                ))}
                <Input value={f.vida} onChange={(e) => setF({ ...f, vida: e.target.value })} inputMode="decimal" className="h-8 w-20 text-xs tnum" aria-label="Outra vida útil" data-testid="imob-fila-vida" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label className="text-xs text-neutro-600">Nº de patrimônio</Label><Input value={f.numero_patrimonio} onChange={(e) => setF({ ...f, numero_patrimonio: e.target.value })} placeholder="Ex.: FH-001" /></div>
              <div className="space-y-1.5"><Label className="text-xs text-neutro-600">Onde está</Label><Input value={f.localizacao} onChange={(e) => setF({ ...f, localizacao: e.target.value })} placeholder="Ex.: Produção" /></div>
            </div>
            {valido && (
              <p className="rounded-lg bg-brand-50 px-3 py-2 text-xs text-brand-900">
                Deprecia <b className="tnum">{brl(mensal)}</b> por mês{terminaEm ? <> e termina em <b>{nomeMes(terminaEm)}</b></> : null}.
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex gap-1">
                <Button variant="ghost" size="sm" disabled={i === 0} onClick={() => setI(i - 1)}><ChevronLeft className="h-4 w-4" />Voltar</Button>
                <Button variant="ghost" size="sm" onClick={() => setI(i + 1)} data-testid="imob-fila-pular"><SkipForward className="h-4 w-4" />Pular</Button>
              </div>
              <Button onClick={confirmar} disabled={!valido || salvando} data-testid="imob-fila-confirmar">
                {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}Confirmar e próximo
                <kbd className="ml-1 hidden sm:inline-flex items-center rounded border border-white/30 px-1 text-[10px]"><CornerDownLeft className="h-3 w-3" /></kbd>
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
