import { useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/DateField";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/PageHeader";
import { MovTable, descricaoMov } from "@/components/MovTable";
import { useApi, useResource, errMsg } from "@/lib/api";
import { toast } from "sonner";
import { brl, dataBR, TIPOS } from "@/lib/format";

const TODOS = "todos";
const dec = (v, d) => Number(v || 0).toFixed(d).replace(".", ",");

function exportarCSV(movs) {
  const cab = ["Data", "Tipo", "Insumo", "Unidade", "Produto", "Qtd produto", "Motivo/origem", "Quantidade", "Custo unitário", "Custo total"];
  const linhas = movs.map((m) => [
    dataBR(m.data), TIPOS[m.tipo], m.insumo_nome, m.unidade, m.produto_nome || "", m.quantidade_produto ?? "",
    descricaoMov(m), dec(m.quantidade, 4), dec(m.custo_unitario, 4), dec(m.custo_total, 2),
  ]);
  const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = [cab, ...linhas].map((l) => l.map(esc).join(";")).join("\n");
  const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "movimentacoes.csv";
  a.click();
  URL.revokeObjectURL(url);
}

const Filtro = ({ label, children }) => (
  <div className="space-y-1.5"><Label className="text-xs text-neutro-600">{label}</Label>{children}</div>
);

const ResumoCard = ({ label, valor, periodo, testid }) => (
  <Card className="shadow-none p-5">
    <div className="text-xs font-medium text-neutro-500 uppercase tracking-wide">{label}</div>
    <div className="mt-2 text-2xl font-semibold tnum" data-testid={testid}>{valor == null ? "…" : brl(valor)}</div>
    <div className="text-xs text-neutro-500 mt-1">{periodo} · filtros de tipo e insumo não se aplicam</div>
  </Card>
);

export default function Movimentacoes() {
  const [inicio, setInicio] = useState("");
  const [fim, setFim] = useState("");
  const [tipo, setTipo] = useState(TODOS);
  const [insumo, setInsumo] = useState(TODOS);
  const { data: insumos } = useResource("/insumos");
  const params = {};
  if (inicio) params.inicio = inicio;
  if (fim) params.fim = fim;
  if (tipo !== TODOS) params.tipo = tipo;
  if (insumo !== TODOS) params.insumo_id = insumo;
  const { data, reload } = useResource("/movimentacoes", params);
  const { data: resumo, reload: reloadResumo } = useResource("/resumo", { ...(inicio && { inicio }), ...(fim && { fim }) });
  const api = useApi();
  const excluir = async (m) => {
    try {
      await api("delete", `/baixas/${m.id}`);
      toast.success("Baixa excluída e estoque devolvido");
      reload();
      reloadResumo();
      return true;
    } catch (e) {
      toast.error(errMsg(e));
      return false;
    }
  };
  const periodo = inicio || fim ? `${inicio ? dataBR(inicio) : "início"} a ${fim ? dataBR(fim) : "hoje"}` : "Todo o histórico";
  const movs = data || [];
  return (
    <div>
      <PageHeader title="Movimentações" subtitle="Histórico de entradas, baixas e ajustes">
        <Button variant="outline" onClick={() => exportarCSV(movs)} disabled={!movs.length} data-testid="exportar-csv-btn"><Download className="h-4 w-4 mr-1" />Exportar CSV</Button>
      </PageHeader>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-4">
        <Filtro label="De"><DateField value={inicio} onChange={setInicio} testid="filtro-inicio" /></Filtro>
        <Filtro label="Até"><DateField value={fim} onChange={setFim} testid="filtro-fim" /></Filtro>
        <Filtro label="Tipo">
          <Select value={tipo} onValueChange={setTipo}>
            <SelectTrigger className="bg-card" data-testid="filtro-tipo"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={TODOS}>Todos os tipos</SelectItem>
              {Object.entries(TIPOS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
            </SelectContent>
          </Select>
        </Filtro>
        <Filtro label="Insumo">
          <Select value={insumo} onValueChange={setInsumo}>
            <SelectTrigger className="bg-card" data-testid="filtro-insumo"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={TODOS}>Todos os insumos</SelectItem>
              {(insumos || []).map((i) => <SelectItem key={i.id} value={i.id}>{i.nome}</SelectItem>)}
            </SelectContent>
          </Select>
        </Filtro>
      </div>
      <div className="grid gap-4 sm:grid-cols-3 mb-4">
        <ResumoCard label="CMV do período" valor={resumo?.cmv} periodo={periodo} testid="resumo-cmv" />
        <ResumoCard label="Perdas do período" valor={resumo?.perdas} periodo={periodo} testid="resumo-perdas" />
        <ResumoCard label="Uso e consumo do período" valor={resumo?.consumo} periodo={periodo} testid="resumo-consumo" />
      </div>
      <Card className="shadow-none"><MovTable movs={movs} onExcluir={excluir} /></Card>
      <p className="text-xs text-neutro-500 mt-2" data-testid="mov-contagem">{movs.length} movimentação(ões)</p>
    </div>
  );
}
