import { useMemo, useState } from "react";
import { toast } from "sonner";
import { PackageMinus, ClipboardList } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { DateField } from "@/components/DateField";
import { Estado } from "@/components/Estado";
import { SkeletonCartoes } from "@/components/ui/skeleton";
import { useApi, useResource, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";
import { hojeISO, dataBR } from "@/lib/format";
import { Campo, ItensEditor, novaLinha, linhasValidas, num } from "./comum";
import { SemCadastro, SoVisualizar, UltimosDoDia, usePreenchimentoUrl, useResponsavelPadrao } from "./Lancar";
import { Balcao, SeletorModo, RodapeSalvar, BotaoRepetir, useModo, ultimoLancamento } from "./Balcao";

const MOTIVOS = [
  ["montagem", "Montagem / venda", "Vasos que saíram para montar e vender"],
  ["defeito", "Defeito / falha", "Perda por falha de impressão"],
  ["ajuste", "Ajuste de contagem", "Correção depois de contar o estoque"],
  ["uso_interno", "Uso interno / amostra", "Foto, mostruário, brinde"],
];

export default function Baixa() {
  const api = useApi();
  const podeEditar = useEdicao();
  const { data: cad, error, reload } = useResource("/producao/cadastros");
  const [versao, setVersao] = useState(0);
  const { data: est } = useResource("/producao/estoque", { v: versao });
  const [modo, setModo] = useModo();
  const [f, setF] = useState({ data: hojeISO(), motivo: "montagem", responsavel: "", observacao: "" });
  const [linhas, setLinhas] = useState([novaLinha()]);
  const [sel, setSel] = useState({ modelo_id: "", cor_id: "" });
  const [salvando, setSalvando] = useState(false);
  const [repetindo, setRepetindo] = useState(false);
  const [veioDe, setVeioDe] = useState("");
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v?.target ? v.target.value : v }));
  const saldo = useMemo(() => new Map((est?.itens || []).map((i) => [`${i.modelo_id}|${i.cor_id}`, i.saldo])), [est]);
  const validas = linhasValidas(linhas);
  const total = validas.reduce((a, l) => a + Number(l.quantidade), 0);
  const excede = validas.some((l) => Number(l.quantidade) > (saldo.get(`${l.modelo_id}|${l.cor_id}`) || 0));
  useResponsavelPadrao(setF);

  usePreenchimentoUrl(cad, (s, nome) => {
    setSel(s);
    setLinhas([{ ...novaLinha(), ...s }]);
    setVeioDe(nome);
  });

  const repetir = async () => {
    setRepetindo(true);
    try {
      const u = await ultimoLancamento(api, "baixa");
      if (!u) toast.info("Ainda não há baixa para repetir.");
      else {
        setLinhas(u.itens.map((m) => ({ ...novaLinha(), modelo_id: m.modelo_id, cor_id: m.cor_id, quantidade: String(m.quantidade) })));
        if (u.motivo) set("motivo")(u.motivo);
        setSel({ modelo_id: u.itens[0].modelo_id, cor_id: u.itens[0].cor_id });
        toast.success(`Itens da baixa de ${dataBR(u.data)} prontos. Confira o saldo e grave.`);
      }
    } catch (e) { toast.error(errMsg(e)); }
    setRepetindo(false);
  };

  const salvar = async () => {
    setSalvando(true);
    try {
      await api("post", "/producao/baixas", {
        ...f, itens: validas.map((l) => ({ modelo_id: l.modelo_id, cor_id: l.cor_id, quantidade: Number(l.quantidade) })),
      });
      toast.success(`Baixa de ${num(total)} vaso(s) registrada`);
      setLinhas([novaLinha()]);
      setF((x) => ({ ...x, observacao: "" }));
      setVeioDe("");
      setVersao((v) => v + 1);
    } catch (e) { toast.error(errMsg(e)); }
    setSalvando(false);
  };

  return (
    <Estado data={cad} error={error} reload={reload} carregando={<SkeletonCartoes n={4} />}>
      {() => (
        <div className="grid gap-4 xl:grid-cols-5">
          <div className="xl:col-span-3 space-y-4">
            {!podeEditar ? <SoVisualizar acao="registrar baixas" /> : <>
            <SemCadastro cad={cad} />
            <Card className="shadow-none">
              <CardHeader className="p-4 sm:p-6 pb-3 sm:pb-3 gap-3 space-y-0 flex-row flex-wrap items-start justify-between">
                <div className="min-w-0">
                  <CardTitle className="text-base flex items-center gap-2"><PackageMinus className="h-4 w-4 text-neutro-400" />Baixa de vasos impressos</CardTitle>
                  <p className="text-xs text-neutro-500 mt-1.5">Tira do saldo de vasos prontos. <b>Não</b> mexe no estoque de insumos nem no CMV.</p>
                </div>
                <BotaoRepetir onClick={repetir} ocupado={repetindo} />
                <SeletorModo modo={modo} setModo={setModo} />
              </CardHeader>
              <CardContent className="p-4 sm:p-6 pt-0 sm:pt-0 space-y-4">
                {veioDe && (
                  <p className="rounded-lg bg-argila-50 px-3 py-2 text-xs text-argila-800 animate-in fade-in slide-in-from-top-2 duration-300" data-testid="veio-do-estoque">
                    <ClipboardList className="inline h-3.5 w-3.5 mr-1 -mt-0.5" />Veio do estoque: <b>{veioDe}</b>. {modo === "balcao" ? "Toque na quantidade." : "Falta a quantidade."}
                  </p>
                )}
                <Campo label="Motivo">
                  <div className="grid gap-2 grid-cols-2">
                    {MOTIVOS.map(([v, t, d]) => (
                      <button key={v} type="button" onClick={() => set("motivo")(v)} data-testid={`motivo-${v}`} aria-pressed={f.motivo === v}
                        className={`text-left rounded-xl border px-3 py-2 transition-all duration-200 active:scale-[.98] ${f.motivo === v ? "border-brand-600 bg-brand-50 ring-1 ring-brand-600" : "hover:bg-neutro-50"}`}>
                        <div className="text-sm font-medium text-neutro-800">{t}</div>
                        <div className="text-xs text-neutro-500 hidden sm:block">{d}</div>
                      </button>
                    ))}
                  </div>
                </Campo>
                <div className="grid gap-3 grid-cols-2">
                  <Campo label="Data"><DateField value={f.data} onChange={set("data")} clearable={false} testid="baixa-data" /></Campo>
                  <Campo label="Responsável">
                    <Input value={f.responsavel} onChange={set("responsavel")} list="baixa-responsaveis" data-testid="baixa-responsavel" />
                    <datalist id="baixa-responsaveis">{cad.responsaveis.map((r) => <option key={r} value={r} />)}</datalist>
                  </Campo>
                </div>
                {modo === "balcao"
                  ? <Balcao cad={cad} linhas={linhas} setLinhas={setLinhas} sel={sel} setSel={setSel} saldo={saldo} tipo="baixa" />
                  : <ItensEditor linhas={linhas} setLinhas={setLinhas} cad={cad} saldo={saldo} />}
                <Campo label="Observação (opcional)"><Input value={f.observacao} onChange={set("observacao")} data-testid="baixa-obs" /></Campo>
                <RodapeSalvar total={total} rotulo="Registrar baixa" onSalvar={salvar} desabilitado={!validas.length || excede || !f.data} salvando={salvando}
                  testid="baixa-salvar" aviso={excede ? "Algum item passou do saldo disponível." : ""} />
              </CardContent>
            </Card>
            </>}
          </div>
          <div className="xl:col-span-2"><UltimosDoDia tipo="baixa" data={f.data} versao={versao} /></div>
        </div>
      )}
    </Estado>
  );
}
