import { useState } from "react";
import { useCategorias, criarCategoria } from "@/lib/categorias";
import { ArrowLeftRight, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SelectBusca } from "@/components/ui/select-busca";
import { useResource } from "@/lib/api";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DateField } from "@/components/DateField";
import { useApi, errMsg } from "@/lib/api";
import { hojeISO } from "@/lib/format";
import { paraNumero } from "@/telas/financeiro/cartoes/util";
import { Campo } from "@/telas/financeiro/contas/ContaDialog";

const inicial = (l, base) => ({
  tipo: l ? (l.valor < 0 ? "saida" : "entrada") : base?.tipo || "saida",
  conta_id: l?.conta_id || base?.conta_id || "",
  data: l?.data || base?.data || hojeISO(),
  descricao: l?.descricao || "",
  valor: l ? String(Math.abs(l.valor)).replace(".", ",") : "",
  categoria_id: l?.categoria_id || "",
  observacao: l?.observacao || "",
});

const Escolha = ({ value, onChange, itens, placeholder, testid }) => (
  <Select value={value} onValueChange={onChange}>
    <SelectTrigger data-testid={testid}><SelectValue placeholder={placeholder} /></SelectTrigger>
    <SelectContent>{itens.map(([v, t]) => <SelectItem key={v} value={v}>{t}</SelectItem>)}</SelectContent>
  </Select>
);

export function ManualDialog({ lanc, contas, categorias, onClose, onSaved }) {
  const api = useApi();
  const [f, setF] = useState(() => inicial(lanc));
  const [salvando, setSalvando] = useState(false);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v?.target ? v.target.value : v }));
  const valido = f.descricao.trim() && f.conta_id && f.data && paraNumero(f.valor) > 0 && f.categoria_id;
  const { data: destino } = useResource(f.categoria_id && f.conta_id ? "/fin/transferencias/destino" : null, { categoria_id: f.categoria_id, conta_id: f.conta_id, tipo: f.tipo });

  const salvar = async (outro) => {
    if (!valido || salvando) return;
    setSalvando(true);
    const body = { ...f, descricao: f.descricao.trim(), valor: paraNumero(f.valor) };
    try {
      const r = lanc ? await api("put", `/fin/lancamentos/${lanc.id}/manual`, body) : await api("post", "/fin/lancamentos/manual", body);
      toast.success(lanc ? "Lançamento atualizado" : "Lançamento criado", r?.transferencia ? { description: r.transferencia } : undefined);
      if (outro) setF(inicial(null, f));
      onSaved(outro);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-lg" data-testid="manual-dialog">
        <DialogHeader><DialogTitle>{lanc ? "Editar lançamento manual" : "Novo lançamento"}</DialogTitle></DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo label="Tipo"><Escolha value={f.tipo} onChange={set("tipo")} testid="manual-tipo-select" itens={[["entrada", "Entrada"], ["saida", "Saída"]]} /></Campo>
          <Campo label="Conta"><Escolha value={f.conta_id} onChange={set("conta_id")} placeholder="Selecione" testid="manual-conta-select" itens={(contas || []).map((c) => [c.id, c.nome])} /></Campo>
          <Campo label="Data"><DateField value={f.data} onChange={set("data")} testid="manual-data" /></Campo>
          <Campo label="Valor (R$)"><Input inputMode="decimal" value={f.valor} onChange={set("valor")} placeholder="0,00" data-testid="manual-valor-input" /></Campo>
          <div className="sm:col-span-2"><Campo label="Descrição"><Input value={f.descricao} onChange={set("descricao")} data-testid="manual-descricao-input" /></Campo></div>
          <div className="sm:col-span-2"><Campo label="Categoria"><SelectBusca onCriar={criarCategoria} value={f.categoria_id} onChange={set("categoria_id")} placeholder="Selecione" busca="Pesquisar classificação..." testid="manual-categoria-select" opcoes={(categorias || []).map((c) => [c.id, c.nome])} /></Campo>
            {destino?.transferencia && (destino.conta ? (
              <p className="mt-2 flex items-start gap-1.5 rounded-md bg-brand-50 px-3 py-2 text-xs text-brand-900">
                <ArrowLeftRight className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                <span>Transferência entre contas: também vai aparecer em <b>{destino.conta.nome}</b> como {f.tipo === "saida" ? "entrada" : "saída"}. Se esse lançamento já existir lá (mesmo valor, até 3 dias de diferença), ele é ligado e não duplica.</span>
              </p>
            ) : (
              <p className="mt-2 flex items-start gap-1.5 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900">
                <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" /><span>{destino.motivo} O lançamento será salvo só nesta conta.</span>
              </p>
            ))}
          </div>
          <div className="sm:col-span-2"><Campo label="Observação (opcional)"><Textarea rows={2} value={f.observacao} onChange={set("observacao")} data-testid="manual-observacao-input" /></Campo></div>
        </div>
        {!valido && <p className="text-xs text-neutro-500" data-testid="manual-validacao">Preencha descrição, conta, data, valor maior que zero e categoria.</p>}
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} data-testid="manual-cancelar-btn">Cancelar</Button>
          {!lanc && <Button variant="outline" onClick={() => salvar(true)} disabled={!valido || salvando} data-testid="manual-salvar-outro-btn">Salvar e criar outro</Button>}
          <Button onClick={() => salvar(false)} disabled={!valido || salvando} data-testid="manual-salvar-btn">{salvando ? "Salvando…" : "Salvar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
