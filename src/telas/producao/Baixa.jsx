import { useMemo, useState } from "react";
import { toast } from "sonner";
import { PackageMinus } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateField } from "@/components/DateField";
import { useApi, useResource, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";
import { hojeISO } from "@/lib/format";
import { Campo, ItensEditor, novaLinha, linhasValidas, num } from "./comum";
import { SemCadastro, SoVisualizar, UltimosDoDia } from "./Lancar";

const MOTIVOS = [
  ["montagem", "Montagem / venda", "Vasos que saíram para montar e vender"],
  ["defeito", "Defeito / falha", "Perda por falha de impressão"],
  ["ajuste", "Ajuste de contagem", "Correção depois de contar o estoque"],
  ["uso_interno", "Uso interno / amostra", "Foto, mostruário, brinde"],
];

export default function Baixa() {
  const api = useApi();
  const podeEditar = useEdicao();
  const { data: cad } = useResource("/producao/cadastros");
  const [versao, setVersao] = useState(0);
  const { data: est } = useResource("/producao/estoque", { v: versao });
  const [f, setF] = useState({ data: hojeISO(), motivo: "montagem", responsavel: "", observacao: "" });
  const [linhas, setLinhas] = useState([novaLinha()]);
  const [salvando, setSalvando] = useState(false);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v?.target ? v.target.value : v }));
  const saldo = useMemo(() => new Map((est?.itens || []).map((i) => [`${i.modelo_id}|${i.cor_id}`, i.saldo])), [est]);
  const validas = linhasValidas(linhas);
  const total = validas.reduce((a, l) => a + Number(l.quantidade), 0);
  const excede = validas.some((l) => Number(l.quantidade) > (saldo.get(`${l.modelo_id}|${l.cor_id}`) || 0));

  const salvar = async () => {
    setSalvando(true);
    try {
      await api("post", "/producao/baixas", {
        ...f, itens: validas.map((l) => ({ modelo_id: l.modelo_id, cor_id: l.cor_id, quantidade: Number(l.quantidade) })),
      });
      toast.success(`Baixa de ${num(total)} vaso(s) registrada`);
      setLinhas([novaLinha()]);
      setF((x) => ({ ...x, observacao: "" }));
      setVersao((v) => v + 1);
    } catch (e) { toast.error(errMsg(e)); }
    setSalvando(false);
  };

  if (!cad) return <p className="text-sm text-neutro-500">Carregando...</p>;
  return (
    <div className="grid gap-4 xl:grid-cols-5">
      <div className="xl:col-span-3 space-y-4">
        {!podeEditar ? <SoVisualizar acao="registrar baixas" /> : <>
        <SemCadastro cad={cad} />
        <Card className="shadow-none">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2"><PackageMinus className="h-4 w-4 text-neutro-400" />Baixa de vasos impressos</CardTitle>
            <p className="text-xs text-neutro-500">Tira do saldo de vasos prontos. <b>Não</b> mexe no estoque de insumos nem no CMV.</p>
          </CardHeader>
          <CardContent className="space-y-4">
            <Campo label="Motivo">
              <div className="grid gap-2 sm:grid-cols-2">
                {MOTIVOS.map(([v, t, d]) => (
                  <button key={v} onClick={() => set("motivo")(v)} data-testid={`motivo-${v}`}
                    className={`text-left rounded-md border px-3 py-2 transition-colors ${f.motivo === v ? "border-brand-600 bg-brand-50 ring-1 ring-brand-600" : "hover:bg-neutro-50"}`}>
                    <div className="text-sm font-medium text-neutro-800">{t}</div>
                    <div className="text-xs text-neutro-500">{d}</div>
                  </button>
                ))}
              </div>
            </Campo>
            <div className="grid gap-3 sm:grid-cols-2">
              <Campo label="Data"><DateField value={f.data} onChange={set("data")} clearable={false} testid="baixa-data" /></Campo>
              <Campo label="Responsável">
                <Input value={f.responsavel} onChange={set("responsavel")} list="baixa-responsaveis" data-testid="baixa-responsavel" />
                <datalist id="baixa-responsaveis">{cad.responsaveis.map((r) => <option key={r} value={r} />)}</datalist>
              </Campo>
            </div>
            <ItensEditor linhas={linhas} setLinhas={setLinhas} cad={cad} saldo={saldo} />
            <Campo label="Observação (opcional)"><Input value={f.observacao} onChange={set("observacao")} data-testid="baixa-obs" /></Campo>
            <div className="flex items-center justify-between border-t pt-4">
              <span className="text-sm text-neutro-600">Total: <b className="tnum text-neutro-900">{num(total)}</b> vaso(s)</span>
              <Button onClick={salvar} disabled={!validas.length || excede || !f.data || salvando} data-testid="baixa-salvar">{salvando ? "Salvando..." : "Registrar baixa"}</Button>
            </div>
          </CardContent>
        </Card>
        </>}
      </div>
      <div className="xl:col-span-2"><UltimosDoDia tipo="baixa" data={f.data} versao={versao} /></div>
    </div>
  );
}
