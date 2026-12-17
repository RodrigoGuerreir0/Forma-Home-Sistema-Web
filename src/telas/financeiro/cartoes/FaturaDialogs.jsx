import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DateField } from "@/components/DateField";
import { useApi, useResource, errMsg } from "@/lib/api";
import { brl, dataBR, hojeISO } from "@/lib/format";
import { mesBR } from "@/telas/financeiro/cartoes/util";

export function PagarDialog({ cartaoId, fatura, onClose, onSaved }) {
  const api = useApi();
  const [data, setData] = useState(hojeISO());
  const pagar = async () => {
    try {
      await api("post", `/fin/cartoes/${cartaoId}/faturas/${fatura.competencia}/pagar`, { data_pagamento: data });
      toast.success("Fatura marcada como paga");
      onSaved();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-sm" data-testid="pagar-dialog">
        <DialogHeader><DialogTitle>Pagar fatura {mesBR(fatura.competencia)}</DialogTitle></DialogHeader>
        <p className="text-sm text-neutro-600">Total: <span className="font-medium tnum">{brl(fatura.alguma_paga ? fatura.total_em_aberto : fatura.total)}</span> · {fatura.parcelas.filter((p) => !p.paga).length} parcela(s){fatura.alguma_paga ? " em aberto" : ""}</p>
        <div className="space-y-1.5"><span className="text-xs text-neutro-600">Data do pagamento</span><DateField value={data} onChange={setData} clearable={false} testid="pagar-data" /></div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} data-testid="pagar-cancelar-btn">Cancelar</Button>
          <Button onClick={pagar} disabled={!data} data-testid="pagar-confirmar-btn">Confirmar pagamento</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function VincularDialog({ cartaoId, fatura, onClose, onSaved }) {
  const api = useApi();
  const { data } = useResource(`/fin/cartoes/${cartaoId}/faturas/${fatura.competencia}/saidas`);
  const [busca, setBusca] = useState("");
  const [sel, setSel] = useState(fatura.vinculo?.lancamento?.id || "");
  const lista = (data || []).filter((l) => l.descricao.toLowerCase().includes(busca.toLowerCase()));
  const salvar = async () => {
    try {
      await api("post", `/fin/cartoes/${cartaoId}/faturas/${fatura.competencia}/vincular`, { lancamento_id: sel });
      toast.success("Fatura vinculada ao extrato");
      onSaved();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-3xl" data-testid="vincular-dialog">
        <DialogHeader><DialogTitle>Vincular fatura {mesBR(fatura.competencia)} ao extrato</DialogTitle></DialogHeader>
        <p className="text-sm text-neutro-600">Total da fatura: <span className="font-medium tnum">{brl(fatura.total)}</span>. Saídas do extrato de 30 dias antes a 30 dias depois do pagamento.</p>
        <Input placeholder="Buscar na descrição" value={busca} onChange={(e) => setBusca(e.target.value)} data-testid="vincular-busca-input" />
        <div className="max-h-80 overflow-y-auto border rounded-md">
          {data && lista.length === 0 ? <p className="text-sm text-neutro-500 p-4">Nenhuma saída encontrada nesse período.</p> : (
            <Table>
              <TableHeader><TableRow><TableHead /><TableHead>Data</TableHead><TableHead>Conta</TableHead><TableHead>Descrição</TableHead><TableHead className="text-right">Valor</TableHead></TableRow></TableHeader>
              <TableBody>
                {lista.map((l) => (
                  <TableRow key={l.id} className={`cursor-pointer ${sel === l.id ? "bg-brand-50" : ""}`} onClick={() => setSel(l.id)} data-testid={`vincular-lanc-${l.id}`}>
                    <TableCell><input type="radio" readOnly checked={sel === l.id} /></TableCell>
                    <TableCell className="tnum whitespace-nowrap">{dataBR(l.data)}</TableCell>
                    <TableCell className="text-xs text-neutro-500 whitespace-nowrap">{l.conta_nome}</TableCell>
                    <TableCell className="text-sm">{l.descricao}</TableCell>
                    <TableCell className={`text-right tnum whitespace-nowrap ${Math.abs(Math.abs(l.valor) - fatura.total) < 0.005 ? "text-green-700 font-medium" : "text-red-700"}`}>{brl(l.valor)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} data-testid="vincular-cancelar-btn">Cancelar</Button>
          <Button onClick={salvar} disabled={!sel} data-testid="vincular-salvar-btn">Salvar vínculo</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
