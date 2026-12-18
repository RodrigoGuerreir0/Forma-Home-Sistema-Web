import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Landmark, ArrowDownCircle, ArrowUpCircle, Scale, CalendarClock, AlertTriangle, ChevronLeft, ChevronRight,
  FileWarning, ShieldCheck, PackageX, ReceiptText, ArrowRight,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/PageHeader";
import { useResource } from "@/lib/api";
import { brl } from "@/lib/format";
import { COR, GraficoArea, GraficoFluxo, BarrasHorizontais, Sparkline, Legenda, brlC, nomeMes, diaMes } from "@/components/graficos";

const MESES_LONGOS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const mesLongo = (c) => `${MESES_LONGOS[Number(c.slice(5, 7)) - 1]} de ${c.slice(0, 4)}`;
function somaMes(c, d) {
  const dt = new Date(Number(c.slice(0, 4)), Number(c.slice(5, 7)) - 1 + d, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
}
const diasAte = (hoje, iso) => Math.round((new Date(iso + "T12:00:00") - new Date(hoje + "T12:00:00")) / 86400000);
const quando = (n) => (n === 0 ? "hoje" : n === 1 ? "amanhã" : n < 0 ? `há ${-n} dia${n === -1 ? "" : "s"}` : `em ${n} dias`);

function Kpi({ label, valor, icon: Icon, detalhe, negativo, children, testid }) {
  return (
    <Card className="shadow-none min-w-0">
      <CardContent className="p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-neutro-500 uppercase tracking-wide leading-tight">{label}</span>
          <Icon className="h-4 w-4 text-neutro-400 shrink-0" />
        </div>
        <div className={`mt-2 text-2xl xl:text-xl 2xl:text-2xl font-semibold tnum ${negativo ? "text-red-600" : "text-neutro-900"}`} data-testid={testid}>{valor}</div>
        <div className="mt-1 flex items-end justify-between gap-2 min-h-[20px]">
          {detalhe && <span className="text-xs text-neutro-500">{detalhe}</span>}
          {children}
        </div>
      </CardContent>
    </Card>
  );
}

function Painel({ titulo, subtitulo, acao, children, className = "" }) {
  return (
    <Card className={`shadow-none min-w-0 ${className}`}>
      <CardHeader className="pb-3 flex-row items-start justify-between gap-3 space-y-0">
        <div className="min-w-0">
          <CardTitle className="text-base">{titulo}</CardTitle>
          {subtitulo && <p className="text-xs text-neutro-500 mt-1">{subtitulo}</p>}
        </div>
        {acao}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

const LinkVer = ({ href, children = "Ver tudo" }) => (
  <Link href={href} className="text-sm text-brand-700 hover:underline whitespace-nowrap inline-flex items-center gap-1 shrink-0">
    {children} <ArrowRight className="h-3.5 w-3.5" />
  </Link>
);

function ListaVencimentos({ itens, hoje, vazio }) {
  if (!itens.length) return <p className="text-sm text-neutro-500 py-3">{vazio}</p>;
  return (
    <ul className="divide-y">
      {itens.map((c) => {
        const n = diasAte(hoje, c.vencimento);
        const atrasada = n < 0;
        return (
          <li key={c.id} className="flex items-center gap-3 py-2.5">
            <div className={`w-12 shrink-0 rounded-md border text-center py-1 ${atrasada ? "border-red-200 bg-red-50" : "bg-neutro-50"}`}>
              <div className={`text-sm font-semibold tnum leading-tight ${atrasada ? "text-red-700" : "text-neutro-800"}`}>{c.vencimento.slice(8, 10)}</div>
              <div className="text-[10px] uppercase text-neutro-500 leading-tight">{nomeMes(c.vencimento.slice(0, 7)).slice(0, 3)}</div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-neutro-800 truncate" title={c.descricao}>{c.descricao}</div>
              <div className="text-xs text-neutro-500 truncate">
                {c.fornecedor ? `${c.fornecedor} · ` : ""}
                <span className={atrasada ? "text-red-700 font-medium" : ""}>{atrasada ? `venceu ${quando(n)}` : `vence ${quando(n)}`}</span>
              </div>
            </div>
            <div className="text-sm font-semibold tnum text-neutro-900 shrink-0">{brl(c.valor)}</div>
          </li>
        );
      })}
    </ul>
  );
}

function Pendencia({ href, icon: Icon, qtd, texto, alerta }) {
  if (!qtd) return null;
  return (
    <Link href={href} className="flex items-center gap-3 rounded-md border px-3 py-2.5 hover:bg-neutro-50 transition-colors">
      <Icon className={`h-4 w-4 shrink-0 ${alerta ? "text-red-600" : "text-amber-600"}`} />
      <span className="text-sm text-neutro-700 flex-1 min-w-0">{texto}</span>
      <span className="text-sm font-semibold tnum text-neutro-900">{qtd}</span>
      <ArrowRight className="h-3.5 w-3.5 text-neutro-400" />
    </Link>
  );
}

export default function Dashboard() {
  const [mes, setMes] = useState(null);
  const { data, error } = useResource("/painel", mes ? { mes } : undefined);

  const sparkSaldo = useMemo(() => (data?.bancos ? data.bancos.saldo_diario.slice(-30).map((p) => p.saldo) : []), [data]);
  if (error) return <p className="text-sm text-red-600">Não foi possível carregar o painel. Atualize a página (F5).</p>;
  if (!data) return <p className="text-sm text-neutro-500">Carregando...</p>;

  // cada bloco só chega se o usuário tem acesso à aba de onde ele vem (null = sem acesso)
  const atual = data.mes;
  const ehMesCorrente = atual === data.hoje.slice(0, 7);
  const { bancos, mes_atual: mm, contas_pagar: cp, estoque: est, pendencias: pend } = data;
  const verCustos = !!est.por_mes;
  const contasOrd = bancos ? [...bancos.contas].sort((a, b) => b.saldo - a.saldo).map((c) => ({ nome: c.nome, valor: c.saldo })) : [];
  const projecao = cp?.projecao || null;
  const projFinal = projecao?.at(-1)?.saldo ?? 0;
  const projMin = projecao ? projecao.reduce((m, p) => (p.saldo < m.saldo ? p : m), projecao[0] || { saldo: 0, data: data.hoje }) : null;
  const qtdPend = (pend.pagamentos_sem_identificacao || 0) + (pend.nfe_sem_entrada || 0) + (pend.nfe_so_resumo || 0) + (est.abaixo_minimo?.length || 0)
    + (pend.certificado_dias != null && pend.certificado_dias <= 45 ? 1 : 0);
  const temCustos = verCustos && est.por_mes.some((x) => x.cmv || x.perdas || x.consumo);
  const verPendencias = !!cp || pend.pagamentos_sem_identificacao != null || pend.nfe_sem_entrada != null || est.abaixo_minimo != null || pend.certificado_dias != null;
  const nada = !bancos && !cp && !verCustos && !verPendencias;

  return (
    <div className="space-y-5">
      <PageHeader title="Dashboard" subtitle={`Visão geral da Forma Home · ${mesLongo(atual)}`}>
        <div className="flex items-center gap-1 rounded-md border bg-card p-1">
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setMes(somaMes(atual, -1))} aria-label="Mês anterior" data-testid="mes-anterior"><ChevronLeft className="h-4 w-4" /></Button>
          <span className="w-28 text-center text-sm font-medium capitalize" data-testid="mes-atual">{nomeMes(atual)}</span>
          <Button variant="ghost" size="icon" className="h-8 w-8" disabled={ehMesCorrente} onClick={() => setMes(somaMes(atual, 1))} aria-label="Próximo mês" data-testid="mes-proximo"><ChevronRight className="h-4 w-4" /></Button>
        </div>
      </PageHeader>

      {nada && <p className="text-sm text-neutro-500" data-testid="dashboard-vazio">Os quadros do Dashboard dependem das áreas liberadas para o seu usuário (Financeiro, Insumos, CMV, Fiscal). Nenhuma delas está liberada.</p>}

      {/* Linha 1: números principais */}
      {(bancos || cp) && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {bancos && (
            <>
              <Kpi label="Saldo nos bancos" valor={brl(bancos.saldo_total)} icon={Landmark} negativo={bancos.saldo_total < 0} testid="kpi-saldo"
                detalhe={`c/ corrente: ${brlC(bancos.saldo_corrente)}`}>
                <Sparkline valores={sparkSaldo} largura={80} altura={26} />
              </Kpi>
              <Kpi label="Entradas" valor={brl(mm.entradas)} icon={ArrowDownCircle} detalhe="no mês, sem transferências" testid="kpi-entradas" />
              <Kpi label="Saídas" valor={brl(mm.saidas)} icon={ArrowUpCircle} detalhe="no mês, sem aplicações" testid="kpi-saidas" />
              <Kpi label="Resultado" valor={brl(mm.resultado)} icon={Scale} negativo={mm.resultado < 0} detalhe="entradas − saídas no mês" testid="kpi-resultado" />
            </>
          )}
          {cp && (
            <Kpi label="A pagar em 7 dias" valor={brl(cp.total_7_dias)} icon={CalendarClock} testid="kpi-7dias"
              detalhe={cp.vencidas_qtd ? <span className="text-red-600 font-medium">+ {brl(cp.vencidas_valor)} vencido</span> : `${cp.proximos_7_dias.length} conta(s)`} />
          )}
        </div>
      )}

      {/* Linha 2: saldo + contas */}
      {bancos && (
        <div className="grid gap-4 xl:grid-cols-3">
          <Painel className="xl:col-span-2" titulo="Saldo bancário — últimos 90 dias" subtitulo="Soma de todas as contas, inclusive aplicações, ao fim de cada dia"
            acao={<LinkVer href="/financeiro/lancamentos">Lançamentos</LinkVer>}>
            <GraficoArea pontos={bancos.saldo_diario} rotulo="Saldo" testid="grafico-saldo" />
          </Painel>
          <Painel titulo="Saldo por conta" subtitulo="Hoje">
            <BarrasHorizontais itens={contasOrd} testid="saldo-contas" vazio="Nenhuma conta cadastrada." />
            <div className="mt-4 border-t pt-3 flex justify-between text-sm">
              <span className="text-neutro-500">Total</span>
              <span className={`font-semibold tnum ${bancos.saldo_total < 0 ? "text-red-600" : ""}`}>{brl(bancos.saldo_total)}</span>
            </div>
          </Painel>
        </div>
      )}

      {/* Linha 3: fluxo + vencimentos */}
      {(bancos || cp) && (
        <div className="grid gap-4 xl:grid-cols-5">
          {bancos && (
            <Painel className={cp ? "xl:col-span-3" : "xl:col-span-5"} titulo="Fluxo de caixa — últimos 6 meses" subtitulo="Abaixo de cada mês: o resultado (entradas − saídas)"
              acao={<Legenda itens={[["Entradas", COR.entradas], ["Saídas", COR.saidas]]} />}>
              <GraficoFluxo meses={data.fluxo} testid="grafico-fluxo" />
            </Painel>
          )}
          {cp && (
            <Painel className={bancos ? "xl:col-span-2" : "xl:col-span-5"} titulo="Contas a pagar — próximos 7 dias" subtitulo={`Total: ${brl(cp.total_7_dias)}`} acao={<LinkVer href="/financeiro/contas-pagar" />}>
              {cp.vencidas.length > 0 && (
                <div className="mb-3 rounded-md border border-red-200 bg-red-50/60 px-3 pt-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-red-700 uppercase tracking-wide">
                    <AlertTriangle className="h-3.5 w-3.5" /> Vencidas e não pagas
                  </div>
                  <ListaVencimentos itens={cp.vencidas} hoje={data.hoje} />
                </div>
              )}
              <ListaVencimentos itens={cp.proximos_7_dias} hoje={data.hoje} vazio="Nada vence nos próximos 7 dias." />
            </Painel>
          )}
        </div>
      )}

      {/* Linha 4: projeção + despesas */}
      {bancos && (
        <div className="grid gap-4 xl:grid-cols-2">
          {projecao && (
            <Painel titulo="Projeção de saldo — próximos 30 dias"
              subtitulo="Saldo de hoje menos as contas em aberto (as vencidas já descontadas hoje). Não inclui vendas futuras."
              acao={<div className="text-right shrink-0">
                <div className="text-xs text-neutro-500">em 30 dias</div>
                <div className={`text-sm font-semibold tnum ${projFinal < 0 ? "text-red-600" : ""}`}>{brl(projFinal)}</div>
              </div>}>
              <GraficoArea pontos={projecao} rotulo="Saldo previsto" altura={200} testid="grafico-projecao" />
              {projMin && projMin.saldo < 0 && (
                <p className="mt-2 text-xs text-red-700 flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  Sem novas entradas, o saldo fica negativo a partir de {diaMes(projecao.find((p) => p.saldo < 0).data)}.
                </p>
              )}
            </Painel>
          )}
          <Painel className={projecao ? "" : "xl:col-span-2"} titulo={`Para onde foi o dinheiro — ${nomeMes(atual)}`} subtitulo="Maiores saídas por categoria (sem aplicações e transferências)"
            acao={<LinkVer href="/financeiro/lancamentos">Detalhar</LinkVer>}>
            <BarrasHorizontais itens={data.despesas} cor={COR.saidas} testid="despesas-categoria" vazio="Nenhuma saída classificada neste mês." />
          </Painel>
        </div>
      )}

      {/* Linha 5: estoque + pendências */}
      {(verCustos || verPendencias) && (
        <div className="grid gap-4 xl:grid-cols-2">
          {verCustos && (
            <Painel className={verPendencias ? "" : "xl:col-span-2"} titulo="Estoque" subtitulo="Valor parado em insumos hoje e custos do mês" acao={<LinkVer href="/movimentacoes/cmv">CMV</LinkVer>}>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-md border p-3">
                  <div className="text-xs text-neutro-500">Produção (vira CMV)</div>
                  <div className="text-lg font-semibold tnum">{brl(est.valor_producao)}</div>
                </div>
                <div className="rounded-md border p-3">
                  <div className="text-xs text-neutro-500">Uso e consumo</div>
                  <div className="text-lg font-semibold tnum">{brl(est.valor_consumo)}</div>
                </div>
              </div>
              <table className="mt-4 w-full text-sm">
                <thead>
                  <tr className="text-xs text-neutro-500 border-b">
                    <th className="text-left font-medium py-1.5">Mês</th>
                    <th className="text-right font-medium py-1.5">CMV</th>
                    <th className="text-right font-medium py-1.5">Perdas</th>
                    <th className="text-right font-medium py-1.5">Uso e consumo</th>
                  </tr>
                </thead>
                <tbody className="tnum">
                  {[...est.por_mes].reverse().slice(0, temCustos ? 6 : 1).map((x) => (
                    <tr key={x.mes} className="border-b last:border-0">
                      <td className="py-1.5 capitalize">{nomeMes(x.mes)}</td>
                      <td className="py-1.5 text-right">{brl(x.cmv)}</td>
                      <td className="py-1.5 text-right">{brl(x.perdas)}</td>
                      <td className="py-1.5 text-right">{brl(x.consumo)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!temCustos && <p className="mt-2 text-xs text-neutro-500">Ainda não há baixas de estoque registradas nos últimos 6 meses.</p>}
            </Painel>
          )}

          {verPendencias && (
            <Painel className={verCustos ? "" : "xl:col-span-2"} titulo="Pendências" subtitulo={qtdPend || cp?.vencidas_qtd ? "Itens que pedem a sua atenção" : "Tudo em dia"}>
              <div className="space-y-2">
                {cp && <Pendencia href="/financeiro/contas-pagar" icon={AlertTriangle} alerta qtd={cp.vencidas_qtd} texto="Contas vencidas e não pagas" />}
                {pend.pagamentos_sem_identificacao != null && <Pendencia href="/financeiro/lancamentos" icon={ReceiptText} qtd={pend.pagamentos_sem_identificacao} texto="Lançamentos sem categoria" />}
                {pend.nfe_sem_entrada != null && <Pendencia href="/fiscal/notas" icon={FileWarning} qtd={pend.nfe_sem_entrada} texto="NF-e recebidas sem entrada no estoque" />}
                {pend.nfe_so_resumo != null && <Pendencia href="/fiscal/notas" icon={FileWarning} qtd={pend.nfe_so_resumo} texto="NF-e só com resumo (falta pedir o XML)" />}
                {est.abaixo_minimo != null && <Pendencia href="/insumos" icon={PackageX} alerta qtd={est.abaixo_minimo.length} texto="Insumos abaixo do estoque mínimo" />}
                {pend.certificado_dias != null && pend.certificado_dias <= 45 && (
                  <Pendencia href="/fiscal/certificado" icon={ShieldCheck} alerta={pend.certificado_dias <= 15} qtd={`${pend.certificado_dias} dias`}
                    texto={pend.certificado_dias < 0 ? "Certificado digital vencido" : "Certificado digital vence em"} />
                )}
                {!qtdPend && !cp?.vencidas_qtd && <p className="text-sm text-neutro-500 py-3">Nenhuma pendência.</p>}
              </div>
            </Painel>
          )}
        </div>
      )}
    </div>
  );
}
