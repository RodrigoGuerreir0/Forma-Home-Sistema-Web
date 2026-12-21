import { useState } from "react";
import { useCategorias, criarCategoria } from "@/lib/categorias";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SelectBusca } from "@/components/ui/select-busca";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DateField } from "@/components/DateField";
import { useApi, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";
import { hojeISO } from "@/lib/format";
import { paraNumero } from "@/telas/financeiro/cartoes/util";

const SEM = "__sem__";

export const Campo = ({ label, children }) => (
  <div className="space-y-1.5"><Label className="text-xs text-neutro-600">{label}</Label>{children}</div>
);

const Escolha = ({ value, onChange, opcoes, testid }) => (
  <Select value={value} onValueChange={onChange}>
    <SelectTrigger data-testid={testid}><SelectValue /></SelectTrigger>
    <SelectContent>{opcoes.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
  </Select>
);

const inicial = (c, rec) => ({
  descricao: rec?.descricao ?? (c.descricao || ""), fornecedor: c.fornecedor || "", categoria_id: c.categoria_id || SEM,
  valor: c.valor ? String(rec?.valor ?? c.valor).replace(".", ",") : "", vencimento: c.vencimento || hojeISO(),
  observacao: c.observacao || "", repeticao: c.recorrencia_id ? "recorrente" : "unica", parcelas: "2",
  periodicidade: rec?.periodicidade || "mensal", dia: String(rec?.dia ?? Number((c.vencimento || hojeISO()).slice(8, 10))),
  tipo_valor: rec?.tipo_valor || (c.valor_estimado ? "variavel" : "fixo"), inicio: rec?.inicio || "", termino: rec?.termino || "",
  ajuste: rec?.ajuste || "manter",
});

function CamposRecorrencia({ f, set, edicao }) {
  return (
    <div className="grid grid-cols-2 gap-3 rounded-md border bg-neutro-50 p-3" data-testid="conta-recorrencia-campos">
      <Campo label="Periodicidade">
        {edicao ? <Input value={f.periodicidade} disabled /> : (
          <Escolha value={f.periodicidade} onChange={set("periodicidade")} testid="conta-periodicidade-select"
            opcoes={[["mensal", "Mensal"], ["trimestral", "Trimestral"], ["anual", "Anual"]]} />
        )}
      </Campo>
      <Campo label="Dia do vencimento"><Input inputMode="numeric" value={f.dia} onChange={(e) => set("dia")(e.target.value)} data-testid="conta-dia-input" /></Campo>
      <Campo label="Tipo de valor">
        <Escolha value={f.tipo_valor} onChange={set("tipo_valor")} testid="conta-tipo-valor-select" opcoes={[["fixo", "Fixo"], ["variavel", "Variável (estimado)"]]} />
      </Campo>
      <Campo label="Se cair em fim de semana ou feriado">
        <Escolha value={f.ajuste} onChange={set("ajuste")} testid="conta-ajuste-select"
          opcoes={[["manter", "Manter a data"], ["antecipar", "Antecipar (dia útil anterior)"], ["adiar", "Adiar para o próximo dia útil"]]} />
      </Campo>
      {!edicao && <Campo label="Início"><DateField value={f.inicio} onChange={set("inicio")} testid="conta-inicio" /></Campo>}
      <Campo label="Término (opcional)"><DateField value={f.termino} onChange={set("termino")} testid="conta-termino" /></Campo>
      {f.tipo_valor === "variavel" && <p className="col-span-2 text-xs text-neutro-500">Valor variável: usa o valor acima como estimativa (ou a média das últimas 3 pagas) e, ao pagar, você informa o valor real.</p>}
    </div>
  );
}

export function ContaDialog({ conta, recorrencia, escopo, categorias, onClose, onSaved }) {
  const api = useApi();
  const podeEditar = useEdicao();
  const edicao = Boolean(conta.id);
  const proximas = escopo === "proximas";
  const [f, setF] = useState(inicial(conta, proximas ? recorrencia : null));
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const recorrente = proximas || (!edicao && f.repeticao === "recorrente");
  const diaOk = !recorrente || (Number(f.dia) >= 1 && Number(f.dia) <= 31 && Number.isInteger(Number(f.dia)));
  const parcOk = f.repeticao !== "parcelada" || Number(f.parcelas) >= 2;
  const valido = f.descricao.trim() && paraNumero(f.valor) > 0 && f.vencimento && diaOk && parcOk;
  const [salvando, setSalvando] = useState(false);
  const salvar = async () => {
    if (salvando) return;
    setSalvando(true);
    const body = {
      ...f, categoria_id: f.categoria_id === SEM ? null : f.categoria_id, valor: paraNumero(f.valor), parcelas: Number(f.parcelas) || 1,
      dia: Number(f.dia) || 1, inicio: f.inicio || null, termino: f.termino || null,
    };
    try {
      if (edicao) await api("put", `/fin/contas-pagar/${conta.id}`, body, { escopo: escopo || "esta" });
      else await api("post", "/fin/contas-pagar", body);
      toast.success(edicao ? "Conta atualizada" : "Conta criada");
      onSaved();
    } catch (e) {
      toast.error(errMsg(e));
      setSalvando(false);
    }
  };
  const titulo = !podeEditar ? "Detalhes da conta" : edicao ? (proximas ? "Editar esta e as próximas" : "Editar conta") : "Nova conta";
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto" data-testid="conta-dialog">
        <DialogHeader><DialogTitle>{titulo}</DialogTitle></DialogHeader>
        {/* quem só vê: campos desabilitados (fieldset desabilita tudo dentro) */}
        <fieldset disabled={!podeEditar} className="space-y-4 min-w-0">
          <Campo label="Descrição"><Input value={f.descricao} onChange={(e) => set("descricao")(e.target.value)} placeholder="Ex.: Aluguel do galpão" data-testid="conta-descricao-input" /></Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo label="Fornecedor / beneficiário (opcional)"><Input value={f.fornecedor} onChange={(e) => set("fornecedor")(e.target.value)} data-testid="conta-fornecedor-input" /></Campo>
            <Campo label="Categoria">
              <SelectBusca onCriar={criarCategoria} value={f.categoria_id} onChange={set("categoria_id")} testid="conta-categoria-select" busca="Pesquisar classificação..."
                opcoes={[[SEM, "Sem categoria"], ...(categorias || []).map((c) => [c.id, c.nome])]} />
            </Campo>
            <Campo label={f.repeticao === "parcelada" ? "Valor total (R$)" : "Valor (R$)"}>
              <Input inputMode="decimal" value={f.valor} onChange={(e) => set("valor")(e.target.value)} placeholder="0,00" data-testid="conta-valor-input" disabled={edicao && conta.status === "paga"} />
            </Campo>
            {!proximas && <Campo label={f.repeticao === "parcelada" ? "1º vencimento" : "Vencimento"}><DateField value={f.vencimento} onChange={set("vencimento")} clearable={false} testid="conta-vencimento" /></Campo>}
          </div>
          {!edicao && (
            <div className="grid grid-cols-2 gap-3">
              <Campo label="Repetição">
                <Escolha value={f.repeticao} onChange={set("repeticao")} testid="conta-repeticao-select" opcoes={[["unica", "Única"], ["parcelada", "Parcelada"], ["recorrente", "Recorrente"]]} />
              </Campo>
              {f.repeticao === "parcelada" && <Campo label="Nº de parcelas (uma por mês)"><Input inputMode="numeric" value={f.parcelas} onChange={(e) => set("parcelas")(e.target.value)} data-testid="conta-parcelas-input" /></Campo>}
            </div>
          )}
          {recorrente && <CamposRecorrencia f={f} set={set} edicao={edicao} />}
          {!edicao && f.repeticao === "recorrente" && <p className="text-xs text-neutro-500">As contas dos próximos 3 meses são geradas agora, e as seguintes conforme o tempo passa. Se o início ficar vazio, vale a data de vencimento.</p>}
          <Campo label="Observação"><Textarea rows={2} value={f.observacao} onChange={(e) => set("observacao")(e.target.value)} data-testid="conta-observacao-input" /></Campo>
        </fieldset>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} data-testid="conta-cancelar-btn">{podeEditar ? "Cancelar" : "Fechar"}</Button>
          {podeEditar && <Button onClick={salvar} disabled={!valido || salvando} data-testid="conta-salvar-btn">{salvando ? "Salvando…" : "Salvar"}</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
