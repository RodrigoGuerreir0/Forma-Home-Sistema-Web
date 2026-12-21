import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Printer } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectBusca } from "@/components/ui/select-busca";
import { DateField } from "@/components/DateField";
import { useApi, useResource, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";
import { hojeISO, dataBR } from "@/lib/format";
import { Campo, ItensEditor, novaLinha, linhasValidas, num, Bolinha } from "./comum";

const SEM = "__sem__";

// Aviso que substitui os formulários de lançar/baixar para quem só pode ver a aba.
export function SoVisualizar({ acao }) {
  return (
    <div className="rounded-md border border-neutro-200 bg-neutro-50 px-4 py-3 text-sm text-neutro-700">
      Seu acesso a esta aba é só para visualizar. Para {acao}, peça a um administrador para liberar a edição.
    </div>
  );
}

export function SemCadastro({ cad }) {
  if (!cad || (cad.modelos.some((m) => m.ativo) && cad.cores.some((c) => c.ativo))) return null;
  return (
    <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      Antes de lançar, cadastre os <b>modelos</b> e as <b>cores</b> dos vasos na aba{" "}
      <Link href="/producao/cadastros" className="underline font-medium">Modelos, cores e impressoras</Link>.
    </div>
  );
}

export function UltimosDoDia({ tipo, data, versao }) {
  const { data: movs } = useResource("/producao/movimentos", { inicio: data, fim: data, tipo, v: versao });
  if (!movs?.length) return null;
  return (
    <Card className="shadow-none">
      <CardHeader className="pb-2"><CardTitle className="text-base">{tipo === "entrada" ? "Produção lançada" : "Baixas lançadas"} em {dataBR(data)}</CardTitle></CardHeader>
      <CardContent>
        <ul className="divide-y text-sm">
          {movs.map((m) => (
            <li key={m.id} className="flex items-center gap-3 py-2">
              <Bolinha hex={m.hex} />
              <span className="flex-1 min-w-0 truncate">{m.modelo} · {m.cor}</span>
              <span className="text-xs text-neutro-500 truncate hidden sm:inline">{[m.impressora, m.motivo_nome, m.responsavel].filter(Boolean).join(" · ")}</span>
              <span className="font-semibold tnum w-14 text-right">{num(m.quantidade)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-2 pt-2 border-t flex justify-between text-sm">
          <span className="text-neutro-500">Total do dia</span>
          <span className="font-semibold tnum">{num(movs.reduce((a, m) => a + m.quantidade, 0))}</span>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Lancar() {
  const api = useApi();
  const podeEditar = useEdicao();
  const { data: cad } = useResource("/producao/cadastros");
  const [f, setF] = useState({ data: hojeISO(), impressora_id: SEM, responsavel: "", observacao: "" });
  const [linhas, setLinhas] = useState([novaLinha()]);
  const [salvando, setSalvando] = useState(false);
  const [versao, setVersao] = useState(0);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v?.target ? v.target.value : v }));
  const validas = linhasValidas(linhas);
  const total = validas.reduce((a, l) => a + Number(l.quantidade), 0);

  const salvar = async () => {
    setSalvando(true);
    try {
      await api("post", "/producao/entradas", {
        ...f, impressora_id: f.impressora_id === SEM ? null : f.impressora_id,
        itens: validas.map((l) => ({ modelo_id: l.modelo_id, cor_id: l.cor_id, quantidade: Number(l.quantidade) })),
      });
      toast.success(`${num(total)} vaso(s) lançados no estoque de produção`);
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
        {!podeEditar ? <SoVisualizar acao="lançar produção" /> : <>
        <SemCadastro cad={cad} />
        <Card className="shadow-none">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2"><Printer className="h-4 w-4 text-neutro-400" />Lançar vasos impressos</CardTitle>
            <p className="text-xs text-neutro-500">Entram no estoque de vasos prontos. O estoque de insumos não é alterado.</p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Campo label="Data"><DateField value={f.data} onChange={set("data")} clearable={false} testid="prod-data" /></Campo>
              <Campo label="Impressora">
                <SelectBusca value={f.impressora_id} onChange={set("impressora_id")} testid="prod-impressora"
                  opcoes={[[SEM, "Não informar"], ...cad.impressoras.filter((i) => i.ativa).map((i) => [i.id, i.nome])]} />
              </Campo>
              <Campo label="Responsável">
                <Input value={f.responsavel} onChange={set("responsavel")} list="prod-responsaveis" placeholder="Quem imprimiu" data-testid="prod-responsavel" />
                <datalist id="prod-responsaveis">{cad.responsaveis.map((r) => <option key={r} value={r} />)}</datalist>
              </Campo>
            </div>
            <ItensEditor linhas={linhas} setLinhas={setLinhas} cad={cad} />
            <Campo label="Observação (opcional)"><Input value={f.observacao} onChange={set("observacao")} data-testid="prod-obs" /></Campo>
            <div className="flex items-center justify-between border-t pt-4">
              <span className="text-sm text-neutro-600">Total: <b className="tnum text-neutro-900">{num(total)}</b> vaso(s)</span>
              <Button onClick={salvar} disabled={!validas.length || !f.data || salvando} data-testid="prod-salvar">{salvando ? "Salvando..." : "Lançar produção"}</Button>
            </div>
          </CardContent>
        </Card>
        </>}
      </div>
      <div className="xl:col-span-2"><UltimosDoDia tipo="entrada" data={f.data} versao={versao} /></div>
    </div>
  );
}
