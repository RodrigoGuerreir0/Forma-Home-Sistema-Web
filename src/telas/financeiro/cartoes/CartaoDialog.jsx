import { useState } from "react";
import { useCategorias, criarCategoria } from "@/lib/categorias";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApi, useResource, errMsg } from "@/lib/api";
import { SelectBusca } from "@/components/ui/select-busca";

const Campo = ({ label, children }) => (
  <div className="space-y-1.5"><Label className="text-xs text-neutro-600">{label}</Label>{children}</div>
);

export function CartaoDialog({ cartao, bancos, onClose, onSaved }) {
  const api = useApi();
  const [f, setF] = useState({
    nome: cartao.nome || "", banco: cartao.banco || "", tipo: cartao.tipo || "PJ",
    dia_fechamento: String(cartao.dia_fechamento ?? ""), dia_vencimento: String(cartao.dia_vencimento ?? ""),
    categoria_pagamento_id: cartao.categoria_pagamento_id || "",
  });
  const { data: categorias } = useCategorias();
  const dia = (v) => Number(v) >= 1 && Number(v) <= 31 && Number.isInteger(Number(v));
  const valido = f.nome.trim() && f.banco && dia(f.dia_fechamento) && dia(f.dia_vencimento);
  const salvar = async () => {
    try {
      const body = { ...f, dia_fechamento: Number(f.dia_fechamento), dia_vencimento: Number(f.dia_vencimento), categoria_pagamento_id: f.categoria_pagamento_id || null };
      await api(cartao.id ? "put" : "post", cartao.id ? `/fin/cartoes/${cartao.id}` : "/fin/cartoes", body);
      toast.success("Cartão salvo");
      onSaved();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent data-testid="cartao-dialog">
        <DialogHeader><DialogTitle>{cartao.id ? "Editar cartão" : "Novo cartão"}</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <Campo label="Nome do cartão"><Input value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} placeholder="Ex.: Itaú Visa PJ" data-testid="cartao-nome-input" /></Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo label="Banco">
              <Select value={f.banco} onValueChange={(v) => setF({ ...f, banco: v })}>
                <SelectTrigger data-testid="cartao-banco-select"><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>{bancos.map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}</SelectContent>
              </Select>
            </Campo>
            <Campo label="Tipo">
              <Select value={f.tipo} onValueChange={(v) => setF({ ...f, tipo: v })}>
                <SelectTrigger data-testid="cartao-tipo-select"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="PJ">PJ</SelectItem><SelectItem value="Pessoal">Pessoal</SelectItem></SelectContent>
              </Select>
            </Campo>
            <Campo label="Dia de fechamento"><Input inputMode="numeric" value={f.dia_fechamento} onChange={(e) => setF({ ...f, dia_fechamento: e.target.value })} placeholder="1 a 31" data-testid="cartao-fechamento-input" /></Campo>
            <Campo label="Dia de vencimento"><Input inputMode="numeric" value={f.dia_vencimento} onChange={(e) => setF({ ...f, dia_vencimento: e.target.value })} placeholder="1 a 31" data-testid="cartao-vencimento-input" /></Campo>
          </div>
          <Campo label="Categoria do pagamento da fatura no extrato do banco (opcional)">
            <SelectBusca onCriar={criarCategoria} value={f.categoria_pagamento_id || "__auto"} onChange={(v) => setF({ ...f, categoria_pagamento_id: v === "__auto" ? "" : v })}
              opcoes={[["__auto", "Descobrir pelo nome do cartão"], ...(categorias || []).map((c) => [c.id, c.nome])]} busca="Pesquisar categoria..." quebrar testid="cartao-categoria-pagamento" />
            <p className="text-xs text-neutro-500">Usada na Contabilidade: depois que o extrato deste cartão é importado, o pagamento da fatura no banco baixa a dívida do cartão em vez de virar despesa.</p>
          </Campo>
          {cartao.id && <p className="text-xs text-neutro-500">Mudar o fechamento vale para as próximas compras; as parcelas já lançadas não mudam de fatura.</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} data-testid="cartao-cancelar-btn">Cancelar</Button>
          <Button onClick={salvar} disabled={!valido} data-testid="cartao-salvar-btn">Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
