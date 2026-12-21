import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApi, useResource, errMsg } from "@/lib/api";
import { brl, dataBR } from "@/lib/format";
import { useEdicao } from "@/lib/edicao";

export function DevolucaoSecao({ lanc, onSaved }) {
  const api = useApi();
  const podeEditar = useEdicao();
  const { data: pendentes } = useResource(podeEditar ? "/fin/devolucoes" : null, { status: "aguardando_extrato" });
  const [devId, setDevId] = useState(lanc.devolucao_sugerida?.id || "");
  const dev = (pendentes || []).find((d) => d.id === devId);
  const acao = async (fn, msg) => {
    try { await fn(); toast.success(msg); onSaved(); } catch (e) { toast.error(errMsg(e)); }
  };
  if (lanc.devolucao) {
    const d = lanc.devolucao;
    return (
      <div className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-900 flex flex-wrap items-center justify-between gap-2" data-testid="devolucao-conciliada">
        <span>Devolução conciliada: {d.insumo_nome}{d.fornecedor ? ` · ${d.fornecedor}` : ""}{d.nf_origem ? ` · NF ${d.nf_origem}` : ""} · a receber {brl(d.valor)} · recebido {brl(d.valor_recebido)}</span>
        {podeEditar && <Button variant="ghost" size="sm" onClick={() => acao(() => api("delete", `/fin/devolucoes/${d.id}/vincular`), "Vínculo removido")} data-testid="devolucao-desvincular-btn">Desvincular</Button>}
      </div>
    );
  }
  // só consulta: sem devolução ligada, não há o que mostrar
  if (!podeEditar) return null;
  return (
    <div className="space-y-2">
      <Label className="text-sm">Devolução a receber (aguardando extrato)</Label>
      {pendentes && pendentes.length === 0 ? <p className="text-sm text-neutro-500">Nenhuma devolução aguardando extrato.</p> : (
        <>
          <Select value={devId} onValueChange={setDevId}>
            <SelectTrigger data-testid="devolucao-select"><SelectValue placeholder="Selecione a devolução" /></SelectTrigger>
            <SelectContent>
              {(pendentes || []).map((d) => <SelectItem key={d.id} value={d.id}>{dataBR(d.data)} · {d.insumo_nome}{d.fornecedor ? ` · ${d.fornecedor}` : ""} · {brl(d.valor)}</SelectItem>)}
            </SelectContent>
          </Select>
          {dev && Math.abs(dev.valor - lanc.valor) > 0.005 && (
            <p className="text-xs text-amber-700" data-testid="devolucao-aviso-parcial">
              Crédito de {brl(lanc.valor)} diferente do esperado ({brl(dev.valor)}): será registrado como estorno parcial, diferença {brl(lanc.valor - dev.valor)}.
            </p>
          )}
          <Button size="sm" variant="outline" disabled={!devId} data-testid="devolucao-vincular-btn"
            onClick={() => acao(() => api("post", `/fin/devolucoes/${devId}/vincular`, { lancamento_id: lanc.id }), "Devolução conciliada")}>
            Vincular
          </Button>
        </>
      )}
    </div>
  );
}
