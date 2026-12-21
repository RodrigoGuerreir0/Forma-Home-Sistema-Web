import { useState } from "react";
import Link from "next/link";
import { Landmark, ArrowDownCircle, ArrowUpCircle, FileText, ArrowRight, Plus, CheckCheck } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/DateField";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SkeletonKpis, SkeletonCartoes, Skeleton } from "@/components/ui/skeleton";
import { EstadoErro, EstadoVazio } from "@/components/Estado";
import { Contador } from "@/components/Contador";
import { Anel } from "@/components/Anel";
import { useResource } from "@/lib/api";
import { brl, hojeISO } from "@/lib/format";
import { entrada } from "@/lib/movimento";
import { SoEdicao } from "@/lib/edicao";
import { CartaoBanco } from "@/telas/financeiro/visao/CartaoBanco";
import { NotasEmAberto } from "@/telas/financeiro/visao/NotasEmAberto";

const TODAS = "todas";

const Kpi = ({ label, valor, formato, icon: Icon, tone, testid, extra, i }) => {
  const e = entrada(i, { passo: 50 });
  return (
    <Card className={`shadow-none ${e.className}`} style={e.style}>
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-neutro-500 uppercase tracking-wide">{label}</span>
          <Icon className={`h-4 w-4 ${tone}`} />
        </div>
        <div className="mt-3 text-2xl font-semibold" data-testid={testid}><Contador valor={valor} formato={formato} /></div>
        {extra && <div className="text-xs text-neutro-500 mt-1">{extra}</div>}
      </CardContent>
    </Card>
  );
};

/** Medidor de conciliação: % dos pagamentos do período já identificados; clicar abre os pendentes já filtrados. */
function Medidor({ total, semId, href, i }) {
  const ok = Math.max(0, total - semId);
  const pct = total ? Math.round((ok / total) * 100) : 100;
  const cor = pct === 100 ? "stroke-green-500" : pct >= 80 ? "stroke-brand-500" : "stroke-amber-500";
  const e = entrada(i, { passo: 50 });
  return (
    <Link href={href} className={`group block rounded-xl border bg-card p-4 transition-all hover:border-brand-300 hover:shadow-md ${e.className}`} style={e.style}
      data-testid="fin-medidor-conciliacao" title={semId ? "Abrir os pagamentos sem identificação" : "Abrir os lançamentos"}>
      <div className="flex items-center gap-4">
        <Anel partes={[{ valor: ok, cor }]} total={total || 1} tamanho="h-20 w-20" espessura={4} rotulo={`${pct}% identificados`}>
          <span className="text-lg font-bold tnum text-neutro-900"><Contador valor={pct} />%</span>
        </Anel>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium uppercase tracking-wide text-neutro-500">Conciliação</div>
          <div className="text-sm text-neutro-800"><b className="tnum">{ok}</b> de <span className="tnum">{total}</span> pagamentos identificados</div>
          <div className={`mt-1 text-xs font-medium ${semId ? "text-amber-700" : "text-green-700"}`}>
            {semId ? <><span className="tnum" data-testid="fin-kpi-sem-id">{semId}</span> sem identificação · <span className="underline">Identificar</span></> : <><span className="sr-only" data-testid="fin-kpi-sem-id">0</span><CheckCheck className="inline h-3.5 w-3.5 mr-0.5" />Tudo identificado</>}
          </div>
        </div>
        <ArrowRight className="h-4 w-4 shrink-0 text-neutro-300 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-600" />
      </div>
    </Link>
  );
}

export default function VisaoGeral() {
  const hoje = hojeISO();
  const [conta, setConta] = useState(TODAS);
  const [inicio, setInicio] = useState(`${hoje.slice(0, 7)}-01`);
  const [fim, setFim] = useState(hoje);
  const params = { ...(conta !== TODAS && { conta_id: conta }), ...(inicio && { inicio }), ...(fim && { fim }) };
  const { data, error, reload } = useResource("/fin/dashboard", params);
  const qs = new URLSearchParams({ situacao: "sem_identificacao", tipo: "saida", ...(inicio && { inicio }), ...(fim && { fim }), ...(conta !== TODAS && { conta_id: conta }), conciliar: "1" }).toString();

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
  return (
    <div>
      {filtros}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 mb-6">
        <Kpi i={0} label={nomeConta ? `Saldo · ${nomeConta}` : "Saldo consolidado"} valor={data.saldo} formato={brl} icon={Landmark} tone="text-brand-700" testid="fin-kpi-saldo" extra="Saldo atual" />
        <Kpi i={1} label="Entradas" valor={data.entradas} formato={brl} icon={ArrowDownCircle} tone="text-green-700" testid="fin-kpi-entradas" extra="No período" />
        <Kpi i={2} label="Saídas" valor={data.saidas} formato={brl} icon={ArrowUpCircle} tone="text-red-700" testid="fin-kpi-saidas" extra="No período" />
        <Kpi i={3} label="Notas em aberto" valor={data.notas_em_aberto_total} formato={brl} icon={FileText} tone="text-brand-700" testid="fin-kpi-notas-aberto" extra={`${data.notas_em_aberto_qtd} nota(s)`} />
        <div className="sm:col-span-2 lg:col-span-4 xl:col-span-1">
          <Medidor i={4} total={total} semId={data.pagamentos_sem_identificacao} href={`/financeiro/lancamentos?${qs}`} />
        </div>
      </div>

      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-base font-semibold text-neutro-900">Saldo por banco</h2>
        {conta !== TODAS && <button type="button" className="text-xs text-brand-700 underline" onClick={() => setConta(TODAS)} data-testid="fin-ver-todas-contas">Ver todas</button>}
      </div>
      <div data-testid="saldos-por-banco" className="mb-6">
        {data.contas.length === 0 ? (
          <EstadoVazio compacto icone={Landmark} titulo="Nenhuma conta cadastrada" texto="Cadastre a conta do banco para importar extratos."
            acao={<SoEdicao><Button asChild size="sm" variant="outline"><Link href="/financeiro/cadastros"><Plus className="h-4 w-4 mr-1" />Cadastrar conta</Link></Button></SoEdicao>} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {data.contas.map((c, i) => (
              <CartaoBanco key={c.id} c={c} i={i} ativo={conta === c.id} onClick={() => setConta(conta === c.id ? TODAS : c.id)} />
            ))}
          </div>
        )}
      </div>

      <NotasEmAberto notas={data.notas_em_aberto} qtd={data.notas_em_aberto_qtd} quitadas={data.notas_quitadas} onChange={reload} />
    </div>
  );
}
