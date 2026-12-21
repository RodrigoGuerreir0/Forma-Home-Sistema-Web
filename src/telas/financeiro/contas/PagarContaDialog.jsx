import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { DateField } from "@/components/DateField";
import { useApi, useResource, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";
import { brl, dataBR, hojeISO } from "@/lib/format";
import { paraNumero } from "@/telas/financeiro/cartoes/util";
import { Campo } from "@/telas/financeiro/contas/ContaDialog";

const SEM = "__sem__";

function Saidas({ contaId, data, valor, sel, setSel }) {
  const { data: lista } = useResource(`/fin/contas-pagar/${contaId}/saidas`, { data, valor });
  const [busca, setBusca] = useState("");
  const [todas, setTodas] = useState(false);
  const itens = (lista || []).filter((l) => (todas || l.sugerido) && l.descricao.toLowerCase().includes(busca.toLowerCase()));
  return (
    <div className="space-y-2" data-testid="pagar-saidas">
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium">Vincular ao extrato (opcional)</span>
        <Button size="sm" variant="ghost" className="ml-auto h-7 text-xs" onClick={() => setTodas(!todas)} data-testid="pagar-saidas-todas-btn">
          {todas ? "Só sugestões" : "Ver todas as saídas (±30 dias)"}
        </Button>
      </div>
      {todas && <Input placeholder="Buscar na descrição" value={busca} onChange={(e) => setBusca(e.target.value)} data-testid="pagar-saidas-busca" />}
      <div className="max-h-56 overflow-auto border rounded-md">
        {lista && itens.length === 0 ? (
          <p className="text-xs text-neutro-500 p-3">{todas ? "Nenhuma saída encontrada." : "Nenhuma saída de mesmo valor até 3 dias da data. Você pode pagar sem vincular e vincular depois."}</p>
        ) : (
          <Table>
            <TableHeader><TableRow><TableHead /><TableHead>Data</TableHead><TableHead>Conta</TableHead><TableHead>Descrição</TableHead><TableHead className="text-right">Valor</TableHead></TableRow></TableHeader>
            <TableBody>
              {itens.map((l) => (
                <TableRow key={l.id} className={`cursor-pointer ${sel === l.id ? "bg-brand-50" : ""}`} onClick={() => setSel(sel === l.id ? "" : l.id)} data-testid={`pagar-saida-${l.id}`}>
                  <TableCell><input type="radio" readOnly checked={sel === l.id} /></TableCell>
                  <TableCell className="tnum whitespace-nowrap">{dataBR(l.data)}</TableCell>
                  <TableCell className="text-xs text-neutro-500 whitespace-nowrap">{l.conta_nome}</TableCell>
                  <TableCell className="text-sm">{l.descricao}{l.sugerido && <Badge variant="outline" className="ml-2 bg-brand-50 text-brand-800 border-brand-200">Sugerido</Badge>}</TableCell>
                  <TableCell className="text-right tnum whitespace-nowrap">{brl(l.valor)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}

export function PagarContaDialog({ conta, contasBancarias, somenteVincular, onClose, onSaved }) {
  const api = useApi();
  const podeEditar = useEdicao();
  const [data, setData] = useState(conta.data_pagamento || hojeISO());
  const [valor, setValor] = useState(String(conta.valor_pago ?? conta.valor).replace(".", ","));
  const [contaId, setContaId] = useState(conta.conta_bancaria_id || SEM);
  const [sel, setSel] = useState("");
  const v = paraNumero(valor);
  const dif = Math.round((v - conta.valor) * 100) / 100;
  const salvar = async () => {
    try {
      if (somenteVincular) {
        await api("post", `/fin/contas-pagar/${conta.id}/vincular`, { lancamento_id: sel });
        toast.success("Conta conciliada com o extrato");
      } else {
        const r = await api("post", `/fin/contas-pagar/${conta.id}/pagar`, {
          data_pagamento: data, valor_pago: v, conta_id: contaId === SEM ? null : contaId, lancamento_id: sel || null,
        });
        if (r.aviso) toast.warning(r.aviso);
        else toast.success(sel ? "Conta paga e conciliada" : "Conta paga");
      }
      onSaved();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="pagar-conta-dialog">
        <DialogHeader><DialogTitle>{somenteVincular ? "Vincular ao extrato" : "Pagar conta"}</DialogTitle></DialogHeader>
        <p className="text-sm text-neutro-600"><span className="font-medium text-neutro-800">{conta.descricao}</span> · vence {dataBR(conta.vencimento)} · {brl(conta.valor)}{conta.valor_estimado && conta.status !== "paga" ? " (estimado)" : ""}</p>
        {!somenteVincular && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Campo label="Data do pagamento"><DateField value={data} onChange={setData} clearable={false} testid="pagar-conta-data" /></Campo>
            <Campo label="Valor pago (R$)"><Input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} data-testid="pagar-conta-valor-input" /></Campo>
            <Campo label="Conta bancária">
              <Select value={contaId} onValueChange={setContaId}>
                <SelectTrigger data-testid="pagar-conta-banco-select"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={SEM}>Não informar</SelectItem>
                  {(contasBancarias || []).map((c) => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}
                </SelectContent>
              </Select>
            </Campo>
            {v > 0 && Math.abs(dif) >= 0.005 && (
              <p className="sm:col-span-3 text-xs text-amber-800" data-testid="pagar-conta-diferenca">{dif > 0 ? "Juros/acréscimo" : "Desconto"} de {brl(Math.abs(dif))} em relação ao valor da conta.</p>
            )}
          </div>
        )}
        {(somenteVincular || (data && v > 0)) && (
          <Saidas key={`${data}-${v}`} contaId={conta.id} data={data} valor={somenteVincular ? conta.valor_pago ?? conta.valor : v} sel={sel} setSel={setSel} />
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} data-testid="pagar-conta-cancelar-btn">Cancelar</Button>
          {podeEditar && (
            <Button onClick={salvar} disabled={somenteVincular ? !sel : !(data && v > 0)} data-testid="pagar-conta-confirmar-btn">
              {somenteVincular ? "Vincular" : sel ? "Pagar e vincular" : "Confirmar pagamento"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
