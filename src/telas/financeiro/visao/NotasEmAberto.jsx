import { useState } from "react";
import { CheckCheck, Undo2, FileCheck2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EstadoVazio } from "@/components/Estado";
import { useApi, errMsg } from "@/lib/api";
import { brl, dataBR } from "@/lib/format";
import { entrada } from "@/lib/movimento";
import { useEdicao } from "@/lib/edicao";

const MOTIVOS_QUITAR = ["Desconto / abatimento do fornecedor", "Diferença de centavos / arredondamento", "Pago de outra forma (dinheiro, cartão pessoal...)", "Nota com valor errado"];

function QuitarDialog({ nota, onClose, onConfirmar }) {
  const [motivo, setMotivo] = useState(MOTIVOS_QUITAR[0]);
  const [outro, setOutro] = useState("");
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-md" data-testid="quitar-nota-dialog">
        <DialogHeader>
          <DialogTitle>Dar a NF {nota.numero} como quitada?</DialogTitle>
          <DialogDescription>{nota.fornecedor} · total {brl(nota.valor_total)} · pago {brl(nota.valor_pago)}. A diferença de <b>{brl(nota.em_aberto)}</b> deixa de aparecer como em aberto. Dá para desfazer depois.</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label className="text-xs text-neutro-600">Motivo</Label>
          <Select value={motivo} onValueChange={setMotivo}>
            <SelectTrigger data-testid="quitar-motivo"><SelectValue /></SelectTrigger>
            <SelectContent>{MOTIVOS_QUITAR.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}<SelectItem value="outro">Outro motivo...</SelectItem></SelectContent>
          </Select>
          {motivo === "outro" && <Input value={outro} onChange={(e) => setOutro(e.target.value)} placeholder="Escreva o motivo" />}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={() => onConfirmar(motivo === "outro" ? outro : motivo)} data-testid="quitar-confirmar"><CheckCheck className="h-4 w-4 mr-1" />Dar como quitada</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function NotasQuitadas({ notas, onChange }) {
  const api = useApi();
  const [aberto, setAberto] = useState(false);
  const podeEditar = useEdicao();
  if (!notas?.length) return null;
  const reabrir = async (n) => {
    try { await api("delete", `/fin/notas/${n.id}/quitar`); toast.success(`NF ${n.numero} voltou para em aberto`); onChange(); } catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <div className="mt-3 text-sm">
      <button type="button" className="text-xs text-neutro-500 underline" onClick={() => setAberto(!aberto)} data-testid="notas-quitadas-toggle">
        {aberto ? "Esconder" : "Ver"} notas dadas como quitadas à mão ({notas.length})
      </button>
      <div className={`grid transition-[grid-template-rows,opacity] duration-300 ${aberto ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
        <div className="overflow-hidden">
          <ul className="mt-2 divide-y rounded-md border">
            {notas.map((n) => (
              <li key={n.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
                <span className="font-medium">NF {n.numero}</span><span className="text-neutro-600">{n.fornecedor}</span>
                <span className="text-xs text-neutro-500">quitada em {dataBR(n.quitada_em)}{n.quitada_motivo ? ` · ${n.quitada_motivo}` : ""}{n.diferenca_quitada > 0 ? ` · diferença ${brl(n.diferenca_quitada)}` : ""}</span>
                {podeEditar && <Button variant="ghost" size="sm" className="ml-auto h-7" onClick={() => reabrir(n)}><Undo2 className="h-3.5 w-3.5 mr-1" />Desfazer</Button>}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

/** Notas de compra em aberto como fila: "Dar como quitada" recolhe a linha e oferece Desfazer. */
export function NotasEmAberto({ notas, qtd, quitadas, onChange }) {
  const api = useApi();
  const podeEditar = useEdicao();
  const [quitar, setQuitar] = useState(null);
  const [saindo, setSaindo] = useState({}); // id -> 1 (verde) | 2 (recolhendo)
  const confirmar = async (motivo) => {
    const n = quitar;
    setQuitar(null);
    try {
      await api("post", `/fin/notas/${n.id}/quitar`, { motivo });
      setSaindo((s) => ({ ...s, [n.id]: 1 }));
      setTimeout(() => setSaindo((s) => ({ ...s, [n.id]: 2 })), 350);
      setTimeout(() => { onChange(); setSaindo((s) => { const x = { ...s }; delete x[n.id]; return x; }); }, 900);
      toast.success(`NF ${n.numero} dada como quitada`, {
        action: {
          label: "Desfazer",
          onClick: async () => {
            try { await api("delete", `/fin/notas/${n.id}/quitar`); toast.success(`NF ${n.numero} voltou para em aberto`); onChange(); } catch (e) { toast.error(errMsg(e)); }
          },
        },
      });
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  return (
    <Card className="shadow-none min-w-0 lg:col-span-2">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Notas de compra em aberto {qtd > 10 && <span className="text-sm text-neutro-500 font-normal">(10 de {qtd})</span>}</CardTitle>
      </CardHeader>
      <CardContent>
        <div data-testid="notas-em-aberto">
          {notas.length === 0 ? (
            <EstadoVazio compacto icone={FileCheck2} titulo="Nenhuma nota em aberto" texto="Todas as notas de compra estão pagas." testid="notas-em-aberto-vazio" />
          ) : (
            <ul className="divide-y rounded-xl border">
              {notas.map((n, i) => {
                const e = entrada(i, { passo: 40, de: "bottom-2" });
                const s = saindo[n.id];
                return (
                  <li key={n.id} className={`grid transition-[grid-template-rows,opacity] duration-500 ${s === 2 ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100"} ${e.className}`}
                    style={e.style} data-testid={`nota-aberto-${n.id}`}>
                    <div className="overflow-hidden">
                      <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2.5 text-sm transition-colors duration-300 ${s ? "bg-green-50" : ""}`}>
                        <div className="min-w-0 flex-1">
                          <div className="font-medium text-neutro-900 truncate">
                            {s && <CheckCheck className="inline h-4 w-4 mr-1 text-green-600 animate-in zoom-in-50 duration-300" />}NF {n.numero} · {n.fornecedor}
                          </div>
                          <div className="text-xs text-neutro-500 tnum">Emitida em {dataBR(n.data_emissao)} · total {brl(n.valor_total)} · pago {brl(n.valor_pago)}</div>
                        </div>
                        <div className="text-right">
                          <div className="text-[10px] uppercase tracking-wide text-neutro-500">Em aberto</div>
                          <div className="tnum font-semibold text-amber-800">{brl(n.em_aberto)}</div>
                        </div>
                        {podeEditar && (
                          <Button variant="outline" size="sm" className="h-7 whitespace-nowrap" disabled={!!s} title="A nota já foi paga (com desconto, diferença etc.): tirar de em aberto"
                            onClick={() => setQuitar(n)} data-testid={`quitar-nota-${n.id}`}><CheckCheck className="h-3.5 w-3.5 mr-1" />Dar como quitada</Button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <NotasQuitadas notas={quitadas} onChange={onChange} />
      </CardContent>
      {quitar && <QuitarDialog nota={quitar} onClose={() => setQuitar(null)} onConfirmar={confirmar} />}
    </Card>
  );
}
