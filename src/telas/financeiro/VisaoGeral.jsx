import { useState } from "react";
import Link from "next/link";
import { Landmark, ArrowDownCircle, ArrowUpCircle, FileText, ArrowRight, Plus, CheckCheck, Info } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/DateField";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SkeletonKpis, SkeletonCartoes, Skeleton } from "@/components/ui/skeleton";
import { EstadoErro, EstadoVazio } from "@/components/Estado";
import { Contador } from "@/components/Contador";
import { useResource } from "@/lib/api";
import { brl, dataBR, hojeISO } from "@/lib/format";
import { entrada } from "@/lib/movimento";
import { SoEdicao } from "@/lib/edicao";
import { CartaoBanco } from "@/telas/financeiro/visao/CartaoBanco";
import { NotasEmAberto } from "@/telas/financeiro/visao/NotasEmAberto";

const TODAS = "todas";

const Kpi = ({ label, valor, formato, icon: Icon, tone, testid, extra, i, title }) => {
  const e = entrada(i, { passo: 50 });
  return (
    <Card className={`shadow-none ${e.className}`} style={e.style} title={title}>
      <CardContent className="p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-xs font-medium text-neutro-500 uppercase tracking-wide">{label}</span>
          <Icon className={`h-4 w-4 shrink-0 ${tone}`} />
        </div>
        <div className="mt-3 text-2xl font-semibold" data-testid={testid}>
          {valor == null ? <Skeleton className="h-8 w-32" /> : <Contador valor={valor} formato={formato} />}
        </div>
        {extra && <div className="text-xs text-neutro-500 mt-1">{extra}</div>}
      </CardContent>
    </Card>
  );
};

/**
 * Card de conciliação: dos pagamentos (saídas) do período, quantos já estão identificados (com categoria, nota ou transferência)
 * e quantos faltam. O botão abre os pendentes já filtrados no modo de conciliação.
 * Estreito (coluna da direita no desktop grande): empilhado. Largo (linha inteira no tablet): número, barra e botão lado a lado.
 */
function Medidor({ total, semId, href, hrefTodos, i }) {
  const ok = Math.max(0, total - semId);
  const pct = total ? Math.floor((ok / total) * 100) : 100;
  const tudoOk = semId === 0;
  const barra = tudoOk ? "bg-green-500" : pct >= 80 ? "bg-brand-500" : "bg-amber-500";
  const e = entrada(i, { passo: 50 });
  return (
    <Card className={`h-full shadow-none ${e.className}`} style={e.style} data-testid="fin-medidor-conciliacao"
      title="Pagamentos identificados são as saídas do período que já têm categoria, nota fiscal vinculada ou são transferências entre contas.">
      <CardContent className="flex h-full flex-col p-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-neutro-500 uppercase tracking-wide">Conciliação</span>
          <CheckCheck className={`h-4 w-4 ${tudoOk ? "text-green-700" : "text-amber-600"}`} />
        </div>
        <div className="mt-3 flex flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:gap-6 xl:flex-col xl:items-stretch xl:gap-3">
          <div className="sm:w-48 sm:shrink-0 xl:w-auto">
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-semibold"><Contador valor={pct} />%</span>
              <span className="text-xs text-neutro-500">identificados</span>
            </div>
            <div className="text-xs text-neutro-500 mt-1">
              <span className="tnum font-medium text-neutro-700">{ok}</span> de <span className="tnum">{total}</span> pagamento{total === 1 ? "" : "s"} do período
            </div>
          </div>
          <div className="min-w-0 sm:flex-1" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`${pct}% dos pagamentos identificados`}>
            <div className="h-2 w-full overflow-hidden rounded-full bg-neutro-100">
              <div className={`h-full rounded-full ${barra} transition-[width] duration-700 ease-out`} style={{ width: `${pct}%` }} />
            </div>
            <div className="mt-1.5 flex justify-between gap-2 text-[11px] tnum">
              <span className="text-green-700">{ok} identificado{ok === 1 ? "" : "s"}</span>
              <span className={tudoOk ? "text-neutro-400" : "font-medium text-amber-700"}>
                <span data-testid="fin-kpi-sem-id">{semId}</span> pendente{semId === 1 ? "" : "s"}
              </span>
            </div>
          </div>
          <div className="sm:w-52 sm:shrink-0 xl:mt-auto xl:w-auto">
            {tudoOk ? (
              <Link href={hrefTodos} data-testid="fin-conciliacao-acao" title="Abrir os lançamentos do período"
                className="flex h-9 items-center justify-center gap-1.5 rounded-md bg-green-50 px-3 text-sm font-medium text-green-700 transition-colors hover:bg-green-100">
                <CheckCheck className="h-4 w-4" />Tudo identificado
              </Link>
            ) : (
              <Button asChild size="sm" className="h-9 w-full">
                <Link href={href} data-testid="fin-conciliacao-acao" title="Abre os pagamentos sem identificação, um por vez, para dar categoria ou vincular a nota">
                  Conciliar {semId} pendente{semId === 1 ? "" : "s"}<ArrowRight className="h-4 w-4 ml-1" />
                </Link>
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function VisaoGeral() {
  const hoje = hojeISO();
  const [conta, setConta] = useState(TODAS);
  const [inicio, setInicio] = useState(`${hoje.slice(0, 7)}-01`);
  const [fim, setFim] = useState(hoje);
  const params = { ...(conta !== TODAS && { conta_id: conta }), ...(inicio && { inicio }), ...(fim && { fim }) };
  const { data, error, reload } = useResource("/fin/dashboard", params);
  // período que termina antes de hoje: os saldos mostrados são os do fim do último dia do período (saldo de fechamento)
  const ateSaldo = fim && fim < hoje ? fim : null;
  const { data: hist, error: erroHist } = useResource(ateSaldo ? "/fin/saldos" : null, { ate: ateSaldo });
  const filtroBase = { ...(inicio && { inicio }), ...(fim && { fim }), ...(conta !== TODAS && { conta_id: conta }) };
  const qs = new URLSearchParams({ situacao: "sem_identificacao", tipo: "saida", ...filtroBase, conciliar: "1" }).toString();
  const qsTodos = new URLSearchParams(filtroBase).toString();

  const filtros = (
    <div className="grid gap-4 sm:grid-cols-3 mb-6 max-w-3xl">
      <div className="space-y-1.5"><Label className="text-xs text-neutro-600">Banco / conta</Label>
        <Select value={conta} onValueChange={setConta}>
          <SelectTrigger className="bg-white" data-testid="fin-filtro-conta"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={TODAS}>Todas as contas (consolidado)</SelectItem>
            {(data?.contas || []).map((c) => <SelectItem key={c.id} value={c.id}>{c.nome} · {c.banco}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5"><Label className="text-xs text-neutro-600">De</Label><DateField value={inicio} onChange={setInicio} testid="fin-filtro-inicio" /></div>
      <div className="space-y-1.5"><Label className="text-xs text-neutro-600">Até</Label><DateField value={fim} onChange={setFim} testid="fin-filtro-fim" /></div>
    </div>
  );

  if (error && !data) return <div>{filtros}<EstadoErro erro={error} onTentar={reload} /></div>;
  if (!data) {
    return (
      <div>
        {filtros}
        <SkeletonKpis n={4} />
        <div className="mt-6"><SkeletonCartoes n={3} /></div>
        <Skeleton className="mt-6 h-48 w-full rounded-2xl" />
      </div>
    );
  }
  const nomeConta = data.contas.find((c) => c.id === conta)?.nome;
  const total = data.pagamentos_total ?? data.pagamentos_sem_identificacao;

  // saldo de cada conta: o atual, ou o do fim do período quando ele termina antes de hoje (se esse cálculo falhar, fica o atual)
  const usaHist = !!ateSaldo && !erroHist;
  const histPronto = usaHist && hist?.ate === ateSaldo;
  const saldoDe = (c) => (!usaHist ? c.saldo : histPronto ? hist.contas.find((x) => x.conta_id === c.id)?.saldo ?? 0 : null);
  const rotulo = usaHist ? `Saldo em ${dataBR(ateSaldo)}` : "Saldo agora";
  const saldoKpi = !usaHist ? data.saldo : histPronto ? (conta === TODAS ? hist.total : saldoDe({ id: conta })) : null;
  const explicaSaldo = usaHist
    ? `Saldo no fim do dia ${dataBR(ateSaldo)}, a última data do período escolhido. Para ver o saldo de hoje, coloque a data de hoje em "Até".`
    : "Saldo de hoje, com todos os lançamentos já registrados.";

  return (
    <div>
      {filtros}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 mb-6">
        <Kpi i={0} label={nomeConta ? `Saldo · ${nomeConta}` : "Saldo consolidado"} valor={saldoKpi} formato={brl} icon={Landmark} tone="text-brand-700"
          testid="fin-kpi-saldo" extra={rotulo} title={explicaSaldo} />
        <Kpi i={1} label="Entradas" valor={data.entradas} formato={brl} icon={ArrowDownCircle} tone="text-green-700" testid="fin-kpi-entradas" extra="No período" />
        <Kpi i={2} label="Saídas" valor={data.saidas} formato={brl} icon={ArrowUpCircle} tone="text-red-700" testid="fin-kpi-saidas" extra="No período" />
        <Kpi i={3} label="Notas em aberto" valor={data.notas_em_aberto_total} formato={brl} icon={FileText} tone="text-brand-700" testid="fin-kpi-notas-aberto" extra={`${data.notas_em_aberto_qtd} nota(s)`} />
        <div className="sm:col-span-2 lg:col-span-4 xl:col-span-1">
          <Medidor i={4} total={total} semId={data.pagamentos_sem_identificacao} href={`/financeiro/lancamentos?${qs}`} hrefTodos={`/financeiro/lancamentos?${qsTodos}`} />
        </div>
      </div>

      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 className="flex items-center gap-1.5 text-base font-semibold text-neutro-900">
          Saldo por banco
          <span className="text-xs font-normal text-neutro-500" data-testid="saldos-por-banco-rotulo">· {usaHist ? `em ${dataBR(ateSaldo)}` : "agora"}</span>
          <span title={explicaSaldo} aria-label={explicaSaldo} className="inline-flex cursor-help"><Info className="h-3.5 w-3.5 text-neutro-400" /></span>
        </h2>
        {conta !== TODAS && <button type="button" className="text-xs text-brand-700 underline" onClick={() => setConta(TODAS)} data-testid="fin-ver-todas-contas">Ver todas</button>}
      </div>
      {ateSaldo && erroHist && (
        <p className="mb-2 text-xs text-amber-700" data-testid="saldos-por-banco-erro">Não foi possível calcular o saldo em {dataBR(ateSaldo)}; mostrando o saldo de hoje.</p>
      )}
      <div data-testid="saldos-por-banco" className="mb-6">
        {data.contas.length === 0 ? (
          <EstadoVazio compacto icone={Landmark} titulo="Nenhuma conta cadastrada" texto="Cadastre a conta do banco para importar extratos."
            acao={<SoEdicao><Button asChild size="sm" variant="outline"><Link href="/financeiro/cadastros"><Plus className="h-4 w-4 mr-1" />Cadastrar conta</Link></Button></SoEdicao>} />
        ) : (
          <div className="grid auto-rows-fr gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {data.contas.map((c, i) => (
              <CartaoBanco key={c.id} c={c} i={i} ativo={conta === c.id} onClick={() => setConta(conta === c.id ? TODAS : c.id)}
                saldo={saldoDe(c)} rotulo={rotulo} historico={usaHist} />
            ))}
          </div>
        )}
      </div>

      <NotasEmAberto notas={data.notas_em_aberto} qtd={data.notas_em_aberto_qtd} quitadas={data.notas_quitadas} onChange={reload} />
    </div>
  );
}
