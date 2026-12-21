import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DateField } from "@/components/DateField";
import { useApi, useResource, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";
import { brl, dataBR, hojeISO } from "@/lib/format";
import { mesBR, paraNumero } from "@/telas/financeiro/cartoes/util";

function CompraDialog({ cartaoId, onClose, onSaved }) {
  const api = useApi();
  const [f, setF] = useState({ descricao: "", valor: "", parcelas: "1", data: hojeISO() });
  const valor = paraNumero(f.valor);
  const n = Number(f.parcelas);
  const valido = f.descricao.trim() && valor > 0 && Number.isInteger(n) && n >= 1 && n <= 72 && f.data;
  const parcela = valido ? Math.floor(Math.round(valor * 100) / n) / 100 : 0;
  const salvar = async () => {
    try {
      await api("post", `/fin/cartoes/${cartaoId}/compras`, { descricao: f.descricao, valor_total: valor, parcelas: n, data_compra: f.data });
      toast.success(n > 1 ? `Compra lançada em ${n} parcelas` : "Compra à vista lançada");
      onSaved();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent data-testid="compra-dialog">
        <DialogHeader><DialogTitle>Nova compra no cartão</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5"><Label className="text-xs text-neutro-600">Descrição</Label><Input value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} placeholder="Ex.: Filamentos Voolt" data-testid="compra-descricao-input" /></div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5"><Label className="text-xs text-neutro-600">Valor total (R$)</Label><Input inputMode="decimal" value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value })} placeholder="0,00" data-testid="compra-valor-input" /></div>
            <div className="space-y-1.5"><Label className="text-xs text-neutro-600">Nº de parcelas</Label><Input inputMode="numeric" value={f.parcelas} onChange={(e) => setF({ ...f, parcelas: e.target.value })} data-testid="compra-parcelas-input" /></div>
            <div className="space-y-1.5"><Label className="text-xs text-neutro-600">Data da compra</Label><DateField value={f.data} onChange={(v) => setF({ ...f, data: v })} clearable={false} testid="compra-data" /></div>
          </div>
          {valido && <p className="text-xs text-neutro-500" data-testid="compra-previa">{n === 1 ? `À vista: ${brl(valor)}` : `${n}× de ${brl(parcela)} (ajuste de centavos na última)`}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} data-testid="compra-cancelar-btn">Cancelar</Button>
          <Button onClick={salvar} disabled={!valido} data-testid="compra-salvar-btn">Lançar compra</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function Compras({ cartaoId, onChange }) {
  const api = useApi();
  const podeEditar = useEdicao();
  const { data, reload } = useResource(`/fin/cartoes/${cartaoId}/compras`);
  const [nova, setNova] = useState(false);
  const excluir = async (c) => {
    if (!window.confirm(`Excluir a compra "${c.descricao}" e todas as suas parcelas?`)) return;
    try {
      await api("delete", `/fin/cartoes/compras/${c.id}`);
      toast.success("Compra excluída");
      reload(); onChange();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  return (
    <Card className="shadow-none">
      <CardHeader className="pb-2 flex-row items-center justify-between">
        <CardTitle className="text-base">Compras</CardTitle>
        {podeEditar && <Button size="sm" onClick={() => setNova(true)} data-testid="nova-compra-btn"><Plus className="h-4 w-4 mr-1" />Nova compra</Button>}
      </CardHeader>
      <CardContent>
        {data && data.length === 0 ? <p className="text-sm text-neutro-500 py-4">Nenhuma compra lançada neste cartão.</p> : (
          <Table data-testid="compras-table">
            <TableHeader><TableRow><TableHead>Data</TableHead><TableHead>Descrição</TableHead><TableHead className="text-right">Valor total</TableHead><TableHead>Parcelas</TableHead><TableHead>1ª fatura</TableHead><TableHead /></TableRow></TableHeader>
            <TableBody>
              {(data || []).map((c) => (
                <TableRow key={c.id} data-testid={`compra-row-${c.id}`}>
                  <TableCell className="tnum whitespace-nowrap">{dataBR(c.data_compra)}</TableCell>
                  <TableCell>{c.descricao}</TableCell>
                  <TableCell className="text-right tnum">{brl(c.valor_total)}</TableCell>
                  <TableCell className="tnum">{c.parcelas === 1 ? "À vista" : `${c.parcelas}×`}</TableCell>
                  <TableCell className="tnum">{mesBR(c.primeira_fatura)}</TableCell>
                  <TableCell className="text-right">{podeEditar && <Button variant="ghost" size="icon" onClick={() => excluir(c)} data-testid={`excluir-compra-${c.id}`}><Trash2 className="h-4 w-4" /></Button>}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
      {nova && <CompraDialog cartaoId={cartaoId} onClose={() => setNova(false)} onSaved={() => { setNova(false); reload(); onChange(); }} />}
    </Card>
  );
}
