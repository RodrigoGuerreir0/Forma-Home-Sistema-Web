import { useState } from "react";
import { Plus, Pencil, Landmark } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApi, useResource, errMsg } from "@/lib/api";
import { brl } from "@/lib/format";
import { useEdicao } from "@/lib/edicao";
import { entrada } from "@/lib/movimento";
import { Contador } from "@/components/Contador";
import { Estado } from "@/components/Estado";
import { SkeletonLinhas } from "@/components/ui/skeleton";
import { CategoriasChips } from "@/telas/financeiro/cadastros/CategoriasChips";

function ContaDialog({ conta, bancos, onClose, onSaved }) {
  const api = useApi();
  const [f, setF] = useState({ nome: conta.nome || "", banco: conta.banco || "", saldo_inicial: String(conta.saldo_inicial ?? 0), tipo: conta.tipo || "corrente" });
  const salvar = async () => {
    try {
      const body = { ...f, saldo_inicial: Number(f.saldo_inicial) || 0 };
      await api(conta.id ? "put" : "post", conta.id ? `/fin/contas/${conta.id}` : "/fin/contas", body);
      toast.success("Conta salva");
      onSaved();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent data-testid="conta-dialog">
        <DialogHeader><DialogTitle>{conta.id ? "Editar conta" : "Nova conta bancária"}</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5"><Label className="text-xs text-neutro-600">Nome da conta</Label><Input value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} placeholder="Ex.: Itaú PJ" data-testid="conta-nome-input" /></div>
          <div className="space-y-1.5"><Label className="text-xs text-neutro-600">Banco</Label>
            <Select value={f.banco} onValueChange={(v) => setF({ ...f, banco: v })}>
              <SelectTrigger data-testid="conta-banco-select"><SelectValue placeholder="Selecione" /></SelectTrigger>
              <SelectContent>{bancos.map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5"><Label className="text-xs text-neutro-600">Tipo de conta</Label>
            <Select value={f.tipo} onValueChange={(v) => setF({ ...f, tipo: v })}>
              <SelectTrigger data-testid="conta-tipo-select"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="corrente">Conta corrente</SelectItem>
                <SelectItem value="aplicacao">Aplicações (investimentos)</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-neutro-500">Aplicações e resgates automáticos do extrato são ligados a contas deste tipo.</p>
          </div>
          <div className="space-y-1.5"><Label className="text-xs text-neutro-600">Saldo inicial (R$)</Label>
            <Input type="number" step="0.01" value={f.saldo_inicial} onChange={(e) => setF({ ...f, saldo_inicial: e.target.value })} data-testid="conta-saldo-input" />
            <p className="text-xs text-neutro-500">Saldo da conta antes do primeiro lançamento que você vai importar.</p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} data-testid="conta-cancelar-btn">Cancelar</Button>
          <Button onClick={salvar} disabled={!f.nome.trim() || !f.banco} data-testid="conta-salvar-btn">Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Contas() {
  const podeEditar = useEdicao();
  const { data, error, reload } = useResource("/fin/contas");
  const { data: bancos } = useResource("/fin/bancos");
  const [edit, setEdit] = useState(null);
  return (
    <Card className="shadow-none">
      <CardHeader className="pb-2 flex-row items-center justify-between">
        <CardTitle className="text-base">Contas bancárias</CardTitle>
        {podeEditar && <Button size="sm" onClick={() => setEdit({})} disabled={!bancos} data-testid="nova-conta-btn"><Plus className="h-4 w-4 mr-1" />Nova conta</Button>}
      </CardHeader>
      <CardContent>
        <Estado data={data} error={error} reload={reload} carregando={<SkeletonLinhas n={3} colunas={3} />}
          vazio={data?.length === 0 && { icone: Landmark, titulo: "Nenhuma conta cadastrada", texto: podeEditar ? "Cadastre a conta do banco para importar o extrato." : undefined, compacto: true }}>
          {(lista) => (
            <ul className="divide-y">
              {lista.map((c, i) => {
                const a = entrada(i, { passo: 35 });
                return (
                  <li key={c.id} className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2.5 text-sm ${a.className}`} style={a.style} data-testid={`conta-row-${c.id}`}>
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="grid place-items-center h-8 w-8 shrink-0 rounded-lg bg-neutro-100 text-neutro-500"><Landmark className="h-4 w-4" /></span>
                      <span className="min-w-0">
                        <span className="font-medium">{c.nome}</span>{c.tipo === "aplicacao" && <span className="ml-2 inline-block whitespace-nowrap align-middle text-[11px] leading-4 rounded bg-violet-50 text-violet-800 border border-violet-200 px-1.5 py-0.5">Aplicações</span>}
                        <span className="block text-xs text-neutro-500">{c.banco} · saldo inicial {brl(c.saldo_inicial)}</span>
                      </span>
                    </span>
                    <span className="flex items-center gap-2 ml-auto"><span className={`tnum font-semibold ${c.saldo < 0 ? "text-red-700" : "text-neutro-900"}`}><Contador valor={c.saldo} formato={brl} /></span>
                      {podeEditar && <Button variant="ghost" size="icon" onClick={() => setEdit(c)} aria-label={`Editar ${c.nome}`} data-testid={`editar-conta-${c.id}`}><Pencil className="h-4 w-4" /></Button>}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </Estado>
      </CardContent>
      {edit && bancos && <ContaDialog conta={edit} bancos={bancos} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
    </Card>
  );
}

export default function Cadastros() {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Contas />
      <CategoriasChips />
    </div>
  );
}
