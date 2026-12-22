import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Printer, ClipboardList } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SelectBusca } from "@/components/ui/select-busca";
import { DateField } from "@/components/DateField";
import { Estado } from "@/components/Estado";
import { SkeletonCartoes } from "@/components/ui/skeleton";
import { useApi, useResource, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";
import { useSessao } from "@/lib/sessao";
import { entrada } from "@/lib/movimento";
import { hojeISO, dataBR } from "@/lib/format";
import { Paginacao, usePaginacao } from "@/components/Paginacao";
import { Campo, ItensEditor, novaLinha, linhasValidas, num, Bolinha, useLocal, lerParametros, useTopoAoPaginar } from "./comum";
import { Balcao, SeletorModo, RodapeSalvar, BotaoRepetir, useModo, ultimoLancamento } from "./Balcao";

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
  // um dia cheio de lançamentos vira páginas; o "Total do dia" continua somando todos
  const pag = usePaginacao(movs, { chave: tipo === "entrada" ? "prod.lancar.dia" : "prod.baixa.dia", padrao: 10 });
  const topo = useTopoAoPaginar(pag.pagina);
  if (!movs?.length) return null;
  return (
    <Card ref={topo} className="shadow-none scroll-mt-24" data-testid="ultimos-do-dia">
      <CardHeader className="pb-2"><CardTitle className="text-base">{tipo === "entrada" ? "Produção lançada" : "Baixas lançadas"} em {dataBR(data)}</CardTitle></CardHeader>
      <CardContent>
        <ul className="divide-y text-sm">
          {pag.visiveis.map((m, i) => {
            const e = entrada(i, { passo: 30, limite: 12, de: "right-4" });
            return (
              <li key={m.id} className={`flex items-center gap-3 py-2 ${e.className}`} style={e.style}>
                <Bolinha hex={m.hex} />
                <span className="flex-1 min-w-0 truncate">{m.modelo} · {m.cor}</span>
                <span className="text-xs text-neutro-500 truncate hidden sm:inline">{[m.impressora, m.motivo_nome, m.responsavel].filter(Boolean).join(" · ")}</span>
                <span className="font-semibold tnum w-14 text-right">{num(m.quantidade)}</span>
              </li>
            );
          })}
        </ul>
        <div className="mt-2 pt-2 border-t flex justify-between text-sm">
          <span className="text-neutro-500">Total do dia</span>
          <span className="font-semibold tnum">{num(movs.reduce((a, m) => a + m.quantidade, 0))}</span>
        </div>
        <Paginacao pag={pag} rotulo="lançamentos" testid={tipo === "entrada" ? "ultimos-do-dia-paginacao" : "ultimas-baixas-paginacao"} className="mt-3" />
      </CardContent>
    </Card>
  );
}

/** Preenche a partir de ?modelo=&cor= (clique no estoque), só com cadastros ativos. Roda uma vez, quando os cadastros chegam. */
export function usePreenchimentoUrl(cad, aplicar) {
  const feito = useRef(false);
  useEffect(() => {
    if (!cad || feito.current) return;
    feito.current = true;
    const p = lerParametros();
    const modelo = cad.modelos.find((m) => m.id === p.modelo && m.ativo);
    if (!modelo) return;
    // limpa o endereço: recarregar a página depois de gravar não preenche de novo
    try { window.history.replaceState(window.history.state, "", window.location.pathname); } catch { /* segue */ }
    const cor = cad.cores.find((c) => c.id === p.cor && c.ativo);
    aplicar({ modelo_id: modelo.id, cor_id: cor?.id || "" }, `${modelo.nome}${cor ? ` · ${cor.nome}` : ""}`);
  }, [cad]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Responsável padrão = quem está logado (se o campo ainda estiver vazio). */
export function useResponsavelPadrao(setF) {
  const { usuario } = useSessao();
  const nome = usuario?.nome || "";
  useEffect(() => {
    if (nome) setF((x) => (x.responsavel ? x : { ...x, responsavel: nome }));
  }, [nome, setF]);
}

export default function Lancar() {
  const api = useApi();
  const podeEditar = useEdicao();
  const { data: cad, error, reload } = useResource("/producao/cadastros");
  const [modo, setModo] = useModo();
  const [impMemo, setImpMemo] = useLocal("fh.prod.impressora", SEM);
  const [f, setF] = useState(() => ({ data: hojeISO(), impressora_id: impMemo || SEM, responsavel: "", observacao: "" }));
  const [linhas, setLinhas] = useState([novaLinha()]);
  const [sel, setSel] = useState({ modelo_id: "", cor_id: "" });
  const [salvando, setSalvando] = useState(false);
  const [repetindo, setRepetindo] = useState(false);
  const [veioDe, setVeioDe] = useState("");
  const [versao, setVersao] = useState(0);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v?.target ? v.target.value : v }));
  const validas = linhasValidas(linhas);
  const total = validas.reduce((a, l) => a + Number(l.quantidade), 0);
  useResponsavelPadrao(setF);

  usePreenchimentoUrl(cad, (s, nome) => {
    setSel(s);
    setLinhas([{ ...novaLinha(), ...s }]);
    setVeioDe(nome);
  });

  // impressora lembrada que não existe mais (ou foi desativada) volta para "Não informar"
  const impressoras = (cad?.impressoras || []).filter((i) => i.ativa);
  const impressoraOk = f.impressora_id === SEM || impressoras.some((i) => i.id === f.impressora_id);
  const escolherImpressora = (v) => { set("impressora_id")(v); setImpMemo(v); };

  const repetir = async () => {
    setRepetindo(true);
    try {
      const u = await ultimoLancamento(api, "entrada");
      if (!u) toast.info("Ainda não há lançamento feito à mão para repetir.");
      else {
        setLinhas(u.itens.map((m) => ({ ...novaLinha(), modelo_id: m.modelo_id, cor_id: m.cor_id, quantidade: String(m.quantidade) })));
        if (u.impressora_id && impressoras.some((i) => i.id === u.impressora_id)) escolherImpressora(u.impressora_id);
        setSel({ modelo_id: u.itens[0].modelo_id, cor_id: u.itens[0].cor_id });
        toast.success(`Itens do lançamento de ${dataBR(u.data)} prontos. Confira e grave.`);
      }
    } catch (e) { toast.error(errMsg(e)); }
    setRepetindo(false);
  };

  const salvar = async () => {
    setSalvando(true);
    try {
      await api("post", "/producao/entradas", {
        ...f, impressora_id: f.impressora_id === SEM || !impressoraOk ? null : f.impressora_id,
        itens: validas.map((l) => ({ modelo_id: l.modelo_id, cor_id: l.cor_id, quantidade: Number(l.quantidade) })),
      });
      toast.success(`${num(total)} vaso(s) lançados no estoque de produção`);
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
            {!podeEditar ? <SoVisualizar acao="lançar produção" /> : <>
            <SemCadastro cad={cad} />
            <Card className="shadow-none">
              <CardHeader className="p-4 sm:p-6 pb-3 sm:pb-3 gap-3 space-y-0 flex-row flex-wrap items-start justify-between">
                <div className="min-w-0">
                  <CardTitle className="text-base flex items-center gap-2"><Printer className="h-4 w-4 text-neutro-400" />Lançar vasos impressos</CardTitle>
                  <p className="text-xs text-neutro-500 mt-1.5">Entram no estoque de vasos prontos. O estoque de insumos não é alterado.</p>
                </div>
                <BotaoRepetir onClick={repetir} ocupado={repetindo} />
                <SeletorModo modo={modo} setModo={setModo} />
              </CardHeader>
              <CardContent className="p-4 sm:p-6 pt-0 sm:pt-0 space-y-4">
                {veioDe && (
                  <p className="rounded-lg bg-brand-50 px-3 py-2 text-xs text-brand-800 animate-in fade-in slide-in-from-top-2 duration-300" data-testid="veio-do-estoque">
                    <ClipboardList className="inline h-3.5 w-3.5 mr-1 -mt-0.5" />Veio do estoque: <b>{veioDe}</b>. {modo === "balcao" ? "Toque na quantidade." : "Falta a quantidade."}
                  </p>
                )}
                <div className="grid gap-3 grid-cols-2 sm:grid-cols-3">
                  <Campo label="Data"><DateField value={f.data} onChange={set("data")} clearable={false} testid="prod-data" /></Campo>
                  <Campo label="Impressora">
                    <SelectBusca value={impressoraOk ? f.impressora_id : SEM} onChange={escolherImpressora} testid="prod-impressora"
                      opcoes={[[SEM, "Não informar"], ...impressoras.map((i) => [i.id, i.nome])]} />
                  </Campo>
                  <Campo label="Responsável" className="col-span-2 sm:col-span-1">
                    <Input value={f.responsavel} onChange={set("responsavel")} list="prod-responsaveis" placeholder="Quem imprimiu" data-testid="prod-responsavel" />
                    <datalist id="prod-responsaveis">{cad.responsaveis.map((r) => <option key={r} value={r} />)}</datalist>
                  </Campo>
                </div>
                {modo === "balcao"
                  ? <Balcao cad={cad} linhas={linhas} setLinhas={setLinhas} sel={sel} setSel={setSel} tipo="entrada" />
                  : <ItensEditor linhas={linhas} setLinhas={setLinhas} cad={cad} />}
                <Campo label="Observação (opcional)"><Input value={f.observacao} onChange={set("observacao")} data-testid="prod-obs" /></Campo>
                <RodapeSalvar total={total} rotulo="Lançar produção" onSalvar={salvar} desabilitado={!validas.length || !f.data} salvando={salvando} testid="prod-salvar" />
              </CardContent>
            </Card>
            </>}
          </div>
          <div className="xl:col-span-2"><UltimosDoDia tipo="entrada" data={f.data} versao={versao} /></div>
        </div>
      )}
    </Estado>
  );
}
