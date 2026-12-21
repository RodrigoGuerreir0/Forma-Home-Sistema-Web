import { useState } from "react";
import { useCategorias, criarCategoria } from "@/lib/categorias";
import { Plus, Pencil, Trash2 } from "lucide-react";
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
  const { data, reload } = useResource("/fin/contas");
  const { data: bancos } = useResource("/fin/bancos");
  const [edit, setEdit] = useState(null);
  return (
    <Card className="shadow-none">
      <CardHeader className="pb-2 flex-row items-center justify-between">
        <CardTitle className="text-base">Contas bancárias</CardTitle>
        {podeEditar && <Button size="sm" onClick={() => setEdit({})} disabled={!bancos} data-testid="nova-conta-btn"><Plus className="h-4 w-4 mr-1" />Nova conta</Button>}
      </CardHeader>
      <CardContent>
        {data && data.length === 0 && <p className="text-sm text-neutro-500 py-4">Nenhuma conta cadastrada.</p>}
        <ul className="divide-y">
          {(data || []).map((c) => (
            <li key={c.id} className="flex items-center justify-between py-2.5 text-sm" data-testid={`conta-row-${c.id}`}>
              <span><span className="font-medium">{c.nome}</span>{c.tipo === "aplicacao" && <span className="ml-2 inline-block whitespace-nowrap align-middle text-[11px] leading-4 rounded bg-violet-50 text-violet-800 border border-violet-200 px-1.5 py-0.5">Aplicações</span>} <span className="text-neutro-500">· {c.banco} · saldo inicial {brl(c.saldo_inicial)}</span></span>
              <span className="flex items-center gap-3"><span className="tnum font-medium">{brl(c.saldo)}</span>
                {podeEditar && <Button variant="ghost" size="icon" onClick={() => setEdit(c)} data-testid={`editar-conta-${c.id}`}><Pencil className="h-4 w-4" /></Button>}</span>
            </li>
          ))}
        </ul>
      </CardContent>
      {edit && bancos && <ContaDialog conta={edit} bancos={bancos} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
    </Card>
  );
}

function Categorias() {
  const api = useApi();
  const podeEditar = useEdicao();
  const { data, reload } = useCategorias();
  const [nome, setNome] = useState("");
  const [editando, setEditando] = useState(null);
  const run = async (fn, ok) => {
    try { await fn(); toast.success(ok); reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  const criar = () => run(async () => { await api("post", "/fin/categorias", { nome }); setNome(""); }, "Categoria criada");
  const renomear = () => run(async () => { await api("put", `/fin/categorias/${editando.id}`, { nome: editando.nome }); setEditando(null); }, "Categoria renomeada");
  return (
    <Card className="shadow-none">
      <CardHeader className="pb-2"><CardTitle className="text-base">Categorias de pagamento</CardTitle></CardHeader>
      <CardContent>
        {podeEditar && <div className="flex gap-2 mb-3">
          <Input placeholder="Ex.: Aluguel, Energia, Impostos" value={nome} onChange={(e) => setNome(e.target.value)} onKeyDown={(e) => e.key === "Enter" && nome.trim() && criar()} data-testid="categoria-nome-input" />
          <Button onClick={criar} disabled={!nome.trim()} data-testid="categoria-adicionar-btn"><Plus className="h-4 w-4 mr-1" />Adicionar</Button>
        </div>}
        {data && data.length === 0 && <p className="text-sm text-neutro-500 py-2">Nenhuma categoria criada.</p>}
        <ul className="divide-y">
          {(data || []).map((c) => (
            <li key={c.id} className="flex items-center justify-between py-2 text-sm gap-2" data-testid={`categoria-row-${c.id}`}>
              {editando?.id === c.id ? (
                <Input value={editando.nome} onChange={(e) => setEditando({ ...editando, nome: e.target.value })} onKeyDown={(e) => e.key === "Enter" && renomear()} onBlur={renomear} autoFocus data-testid="categoria-editar-input" />
              ) : (
                <span><span className="font-medium">{c.nome}</span>{c.sistema && <span className="ml-2 inline-block whitespace-nowrap align-middle text-[11px] leading-4 rounded bg-brand-50 text-brand-800 border border-brand-200 px-1.5 py-0.5">{c.sistema === "frete_compra" ? "vai para o custo dos insumos" : "entra no CMV"}</span>} <span className="text-neutro-500">· {c.usos} lançamento(s)</span></span>
              )}
              {podeEditar && <span className="flex shrink-0">
                <Button variant="ghost" size="icon" onClick={() => setEditando({ id: c.id, nome: c.nome })} data-testid={`editar-categoria-${c.id}`}><Pencil className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" disabled={c.usos > 0 || !!c.sistema} title={c.sistema ? "Categoria da mão de obra do CMV" : c.usos > 0 ? "Categoria em uso" : "Excluir"}
                  onClick={() => run(() => api("delete", `/fin/categorias/${c.id}`), "Categoria excluída")} data-testid={`excluir-categoria-${c.id}`}><Trash2 className="h-4 w-4" /></Button>
              </span>}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

export default function Cadastros() {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Contas />
      <Categorias />
    </div>
  );
}
