import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Trash2, Plus, Loader2, FolderOpen } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DateField } from "@/components/DateField";
import { SelectBusca } from "@/components/ui/select-busca";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Skeleton, SkeletonLinhas } from "@/components/ui/skeleton";
import { EstadoErro, EstadoVazio } from "@/components/Estado";
import { PillSelect } from "@/components/PillSelect";
import { useApi, useResource, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";
import { brl, dataBR } from "@/lib/format";
import { entrada } from "@/lib/movimento";
import { Paginacao, usePaginacao } from "@/components/Paginacao";
import { MESES, somaMeses, useTopoAoPaginar } from "./comum";
import { BalancoAoVivo, balancoBase, comDigitado } from "./BalancoAoVivo";

const lerNum = (t) => { const s = String(t ?? "").trim(); return Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s) || 0; };
const Campo = ({ label, children, className = "" }) => <div className={`space-y-1.5 ${className}`}><Label className="text-xs text-neutro-600">{label}</Label>{children}</div>;
const CONTAS_SALDO = [
  ["3.1.01", "Capital social subscrito e integralizado"], ["1.1.3.01", "Estoque de matérias-primas e insumos"], ["1.1.4.01", "Adiantamentos a fornecedores"],
  ["1.2.4.01", "Marcas e patentes"], ["2.1.1.01", "Fornecedores a pagar"], ["2.1.2.01", "Simples Nacional a recolher"], ["2.1.2.02", "INSS a recolher"],
  ["2.1.3.01", "Cartões de crédito a pagar"], ["2.1.3.02", "Obrigações com sócios"], ["3.3.01", "Lucros ou prejuízos acumulados"],
];
const CONTAS_IMOB = [["1.2.3.01", "Máquinas e equipamentos (10 anos)"], ["1.2.3.02", "Móveis e utensílios (10 anos)"], ["1.2.3.03", "Computadores e periféricos (5 anos)"]];
const NOVA = { tipo: "imobilizado", conta: "1.2.3.01", descricao: "", valor: "", data_aquisicao: "", vida_util_anos: "" };
const nomeMesLongo = (m) => `${MESES[Number(m.slice(5, 7)) - 1]}/${m.slice(0, 4)}`;

/** Os 12 meses antes do início da contabilidade (base do RBT12 do Simples). */
const mesesAntes = (inicio) => Array.from({ length: 12 }, (_, k) => somaMeses(`${inicio.slice(0, 7)}-01`, -(12 - k)).slice(0, 7));

export default function Abertura() {
  const api = useApi();
  const podeEditar = useEdicao();
  const { data, error, reload } = useResource("/contabil/config");
  // balancete do dia de início: bancos e saldos já gravados, base do balanço ao vivo
  const { data: bal, error: erroBal, reload: reloadBal } = useResource(data ? "/contabil/balancete" : null, data ? { inicio: data.inicio, fim: data.inicio } : null);
  const [cfg, setCfg] = useState(null);
  const [nova, setNova] = useState(NOVA);
  const [incluindo, setIncluindo] = useState(false);
  const [salvandoCfg, setSalvandoCfg] = useState(false);
  const [excluir, setExcluir] = useState(null);
  const deApi = (d) => ({ inicio: d.inicio, abertura_atividade: d.abertura_atividade || "", receitas: Object.fromEntries(Object.entries(d.receitas_anteriores || {}).map(([m, v]) => [m, String(v).replace(".", ",")])) });
  const reler = useRef(false); // depois de salvar, o formulário volta a mostrar o que a API gravou
  useEffect(() => { if (data && (!cfg || reler.current)) { reler.current = false; setCfg(deApi(data)); } }, [data]); // eslint-disable-line react-hooks/exhaustive-deps
  const valorNova = lerNum(nova.valor);
  const balanco = useMemo(() => (bal ? comDigitado(balancoBase(bal), nova, podeEditar ? valorNova : 0, bal.inicio) : null), [bal, nova, valorNova, podeEditar]);
  const pag = usePaginacao(data?.abertura, { chave: "contab.abertura", padrao: 25 });
  const topo = useTopoAoPaginar(pag.pagina);

  if (error && !data) return <EstadoErro erro={error} onTentar={reload} />;
  if (!data || !cfg) return <div className="grid gap-4 xl:grid-cols-5"><div className="xl:col-span-3"><SkeletonLinhas n={5} /></div><Skeleton className="xl:col-span-2 h-64 rounded-2xl" /></div>;

  const recarregar = () => { reload(); reloadBal(); };
  const grade = mesesAntes(cfg.inicio);
  const outros = Object.keys(cfg.receitas).filter((m) => !grade.includes(m)).sort();
  const sujo = JSON.stringify(cfg) !== JSON.stringify(deApi(data));
  const setReceita = (m, v) => setCfg({ ...cfg, receitas: { ...cfg.receitas, [m]: v } });
  const tirarReceita = (m) => { const r = { ...cfg.receitas }; delete r[m]; setCfg({ ...cfg, receitas: r }); };
  const somaGrade = grade.reduce((a, m) => a + lerNum(cfg.receitas[m]), 0);

  const salvarCfg = async () => {
    setSalvandoCfg(true);
    try {
      await api("put", "/contabil/config", {
        inicio: cfg.inicio, abertura_atividade: cfg.abertura_atividade || null,
        receitas_anteriores: Object.fromEntries(Object.entries(cfg.receitas).filter(([m, v]) => /^\d{4}-\d{2}$/.test(m) && String(v).trim() !== "").map(([m, v]) => [m, lerNum(v)])),
      });
      toast.success("Configuração salva");
      reler.current = true;
      recarregar();
    } catch (e) { toast.error(errMsg(e)); } finally { setSalvandoCfg(false); }
  };
  const adicionar = async () => {
    setIncluindo(true);
    try {
      await api("post", "/contabil/abertura", { ...nova, valor: valorNova, data_aquisicao: nova.tipo === "imobilizado" ? nova.data_aquisicao || null : null, vida_util_anos: nova.vida_util_anos ? lerNum(nova.vida_util_anos) : null });
      toast.success("Saldo de abertura incluído");
      setNova({ ...nova, descricao: "", valor: "", data_aquisicao: "", vida_util_anos: "" });
      recarregar();
    } catch (e) { toast.error(errMsg(e)); } finally { setIncluindo(false); }
  };
  const apagar = async () => {
    const a = excluir;
    setExcluir(null);
    try { await api("delete", `/contabil/abertura/${a.id}`); toast.success("Saldo de abertura excluído"); recarregar(); } catch (e) { toast.error(errMsg(e)); }
  };
  const opcoes = nova.tipo === "imobilizado" ? CONTAS_IMOB : CONTAS_SALDO;
  const nomeDe = (c) => [...CONTAS_SALDO, ...CONTAS_IMOB].find(([v]) => v === c)?.[1];

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
      <div className="min-w-0 xl:col-span-3 space-y-4">
        <Card className="shadow-none rounded-2xl">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Saldos de abertura</CardTitle>
            <p className="text-xs text-neutro-500">Valores que a empresa já tinha em {dataBR(data.inicio)}. Os saldos dos bancos já entram sozinhos (saldo inicial de cada conta). O que não for informado aqui fica em "Ajustes de saldos de abertura" no Patrimônio Líquido.</p>
          </CardHeader>
          <CardContent className="space-y-4">
            {podeEditar && <>
              <PillSelect rotulo="Tipo de saldo" testid="abertura-tipo" valor={nova.tipo} className="w-full sm:w-[28rem]"
                onChange={(v) => setNova({ ...nova, tipo: v, conta: v === "imobilizado" ? "1.2.3.01" : "3.1.01" })}
                opcoes={[{ valor: "imobilizado", label: "Imobilizado (impressoras, móveis…)" }, { valor: "saldo", label: "Outros saldos" }]} />
              <div className="grid gap-3 sm:grid-cols-2">
                <Campo label="Conta"><SelectBusca value={nova.conta} onChange={(v) => setNova({ ...nova, conta: v })} opcoes={opcoes} testid="abertura-conta" /></Campo>
                <Campo label="Descrição"><Input value={nova.descricao} onChange={(e) => setNova({ ...nova, descricao: e.target.value })} placeholder={nova.tipo === "imobilizado" ? "Ex.: 18 impressoras Bambu Lab A1 Mini" : "Ex.: Capital social conforme contrato"} data-testid="abertura-descricao" /></Campo>
                <Campo label="Valor (R$)"><Input value={nova.valor} onChange={(e) => setNova({ ...nova, valor: e.target.value })} inputMode="decimal" className="tnum" data-testid="abertura-valor" /></Campo>
                {nova.tipo === "imobilizado" && (
                  <div className="grid grid-cols-2 gap-3">
                    <Campo label="Data de compra"><DateField value={nova.data_aquisicao} onChange={(v) => setNova({ ...nova, data_aquisicao: v })} /></Campo>
                    <Campo label="Vida útil (anos)"><Input value={nova.vida_util_anos} onChange={(e) => setNova({ ...nova, vida_util_anos: e.target.value })} placeholder="padrão" inputMode="decimal" /></Campo>
                  </div>
                )}
              </div>
              <div className="flex justify-end">
                <Button onClick={adicionar} disabled={incluindo || !nova.descricao.trim() || !valorNova} data-testid="abertura-incluir">
                  {incluindo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}Incluir
                </Button>
              </div>
            </>}
            {!data.abertura.length ? (
              <div className="rounded-xl border"><EstadoVazio compacto icone={FolderOpen} titulo="Nenhum saldo de abertura informado" texto={podeEditar ? "Inclua o capital social, o estoque inicial e os bens que a empresa já tinha." : undefined} /></div>
            ) : (
              <div ref={topo} className="scroll-mt-20">
              <ul className="rounded-xl border divide-y" data-testid="abertura-lista">
                {pag.visiveis.map((a, i) => {
                  const e = entrada(i, { passo: 40, de: "left-3" });
                  return (
                    <li key={a.id} className={`flex items-center gap-3 px-3 py-2 text-sm ${e.className}`} style={e.style} data-testid={`abertura-item-${a.id}`}>
                      <span className="font-mono text-xs text-neutro-400 w-16 shrink-0" title={nomeDe(a.conta) || a.conta}>{a.conta}</span>
                      <span className="flex-1 min-w-0 truncate">{a.descricao}{a.tipo === "imobilizado" && a.data_aquisicao ? <span className="text-xs text-neutro-500"> · comprado em {dataBR(a.data_aquisicao)}{a.vida_util_anos ? ` · ${a.vida_util_anos} anos` : ""}</span> : null}</span>
                      <span className={`tnum font-medium ${a.valor < 0 ? "text-red-600" : ""}`}>{brl(a.valor)}</span>
                      {podeEditar && <Button variant="ghost" size="icon" className="h-8 w-8 text-neutro-400 hover:text-red-600" onClick={() => setExcluir(a)} title="Excluir" data-testid={`abertura-excluir-${a.id}`}><Trash2 className="h-4 w-4" /></Button>}
                    </li>
                  );
                })}
              </ul>
              <Paginacao pag={pag} rotulo="saldos" testid="abertura-paginacao" className="mt-3" />
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="xl:col-span-2 space-y-4">
        {erroBal && !bal ? <EstadoErro erro={erroBal} onTentar={reloadBal} compacto />
          : !balanco ? <Skeleton className="h-48 w-full rounded-2xl" />
            : <BalancoAoVivo b={balanco} inicio={data.inicio} previa={podeEditar && valorNova !== 0} />}

        <Card className="shadow-none rounded-2xl">
          <CardHeader className="pb-3"><CardTitle className="text-base">Configuração</CardTitle></CardHeader>
          {!podeEditar ? (
            // só visualização: mostra a configuração como texto
            <CardContent className="space-y-3 text-sm">
              <Campo label="Início da contabilidade no sistema"><div>{dataBR(cfg.inicio)}</div></Campo>
              <Campo label="Início das atividades da empresa (para o Simples)"><div>{cfg.abertura_atividade ? dataBR(cfg.abertura_atividade) : "Não informado (primeiro mês com vendas)"}</div></Campo>
              <Campo label="Receita bruta dos 12 meses antes do sistema (para o RBT12)">
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                  {grade.map((m) => (
                    <div key={m} className="rounded-lg border px-2 py-1"><div className="text-[10.5px] capitalize text-neutro-500">{nomeMesLongo(m)}</div><div className="text-xs tnum">{cfg.receitas[m] ? brl(lerNum(cfg.receitas[m])) : "–"}</div></div>
                  ))}
                </div>
                {outros.map((m) => <div key={m} className="flex gap-3 text-xs"><span className="w-20 capitalize text-neutro-500">{nomeMesLongo(m)}</span><span className="tnum">{brl(lerNum(cfg.receitas[m]))}</span></div>)}
              </Campo>
            </CardContent>
          ) : (
            <CardContent className="space-y-3">
              <Campo label="Início da contabilidade no sistema"><DateField value={cfg.inicio} onChange={(v) => v && setCfg({ ...cfg, inicio: v })} clearable={false} testid="abertura-inicio" /></Campo>
              <Campo label="Início das atividades da empresa (para o Simples)">
                <DateField value={cfg.abertura_atividade} onChange={(v) => setCfg({ ...cfg, abertura_atividade: v || "" })} />
                <p className="text-[11px] text-neutro-500">Se a empresa tem menos de 12 meses, o RBT12 do Simples usa a média dos meses anteriores × 12 (LC 123, art. 18 §2º). Em branco: primeiro mês com vendas.</p>
              </Campo>
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <Label className="text-xs text-neutro-600">Receita bruta dos 12 meses antes do sistema (para o RBT12)</Label>
                  <span className="text-[11px] text-neutro-500 tnum">soma {brl(somaGrade)}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5" data-testid="abertura-rbt12">
                  {grade.map((m, i) => {
                    const e = entrada(i, { passo: 25, de: "nada" });
                    return (
                      <label key={m} className={`rounded-lg border bg-card px-2 py-1 focus-within:border-brand-400 focus-within:ring-2 focus-within:ring-brand-100 ${cfg.receitas[m] ? "border-brand-200" : ""} ${e.className}`} style={e.style}>
                        <span className="block text-[10.5px] capitalize text-neutro-500">{nomeMesLongo(m)}</span>
                        <input value={cfg.receitas[m] ?? ""} onChange={(ev) => setReceita(m, ev.target.value)} inputMode="decimal" placeholder="0,00"
                          className="w-full bg-transparent text-sm tnum outline-none placeholder:text-neutro-300" data-testid={`abertura-rbt12-${m}`} />
                      </label>
                    );
                  })}
                </div>
                {outros.length > 0 && (
                  <div className="space-y-1 pt-1">
                    <p className="text-[11px] text-neutro-500">Outros meses informados antes:</p>
                    {outros.map((m) => (
                      <div key={m} className="flex items-center gap-2 text-xs">
                        <span className="w-20 capitalize text-neutro-500">{nomeMesLongo(m)}</span>
                        <Input value={cfg.receitas[m]} onChange={(e) => setReceita(m, e.target.value)} className="h-8 tnum" inputMode="decimal" />
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => tirarReceita(m)} title="Tirar este mês"><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    ))}
                  </div>
                )}
                <p className="text-[11px] text-neutro-500">Deixe em branco os meses sem receita ou antes do início das atividades.</p>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                {sujo && <span className="inline-flex items-center gap-1.5 text-xs text-argila-700"><span className="h-2 w-2 rounded-full bg-argila-500 motion-safe:animate-pulse" />alterações não salvas</span>}
                <Button onClick={salvarCfg} disabled={salvandoCfg} data-testid="abertura-salvar-config">{salvandoCfg && <Loader2 className="h-4 w-4 animate-spin" />}Salvar configuração</Button>
              </div>
            </CardContent>
          )}
        </Card>
      </div>

      {podeEditar && excluir && (
        <AlertDialog open onOpenChange={(o) => !o && setExcluir(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Excluir este saldo de abertura?</AlertDialogTitle>
              <AlertDialogDescription asChild>
                <div className="space-y-2 text-sm text-neutro-600">
                  <p><b className="text-neutro-900">{excluir.descricao}</b> · <span className="font-mono">{excluir.conta}</span> · {brl(excluir.valor)}</p>
                  <p>O balanço de abertura muda: o valor sai da conta e a diferença volta para "Ajustes de saldos de abertura".{excluir.tipo === "imobilizado" ? " O bem também some do Imobilizado e a depreciação dele deixa de ir para o DRE." : ""}</p>
                </div>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={apagar} className="bg-red-600 hover:bg-red-700" data-testid="abertura-excluir-confirmar">Sim, excluir</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}
