import { useMemo, useState } from "react";
import {
  Landmark, ArrowDownCircle, ArrowUpCircle, Scale, CalendarClock, AlertTriangle, FileWarning, ShieldCheck, PackageX, ReceiptText, LayoutDashboard,
} from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { EstadoErro, EstadoVazio } from "@/components/Estado";
import { Skeleton, SkeletonKpis } from "@/components/ui/skeleton";
import { useResource } from "@/lib/api";
import { brl, num } from "@/lib/format";
import { COR, GraficoFluxo, BarrasHorizontais, Sparkline, Legenda, brlC, nomeMes, diaMes } from "@/components/graficos";
import { Painel, LinkVer, Selo, diaLongo, diasAte, quando, fimDoMes } from "@/telas/dashboard/comum";
import { Kpi, Comparacao, MiniBarras, AnelMargem } from "@/telas/dashboard/Kpis";
import { LinhaTempoCaixa, gotasDaProjecao } from "@/telas/dashboard/LinhaTempo";
import { PrecisaDeVoce } from "@/telas/dashboard/PrecisaDeVoce";
import { DespesasCategoria } from "@/telas/dashboard/Despesas";
import { BarrasCmv, SERIES_CMV } from "@/telas/dashboard/EstoqueCmv";
import { SeletorMes } from "@/telas/dashboard/SeletorMes";
import { ListaVencimentos, MaisContas } from "@/telas/dashboard/Vencimentos";

/** Pendências do painel viram os chips da faixa "Precisa de você" (só as que o usuário pode ver). */
function montarPendencias(data) {
  const { contas_pagar: cp, estoque: est, pendencias: pend, hoje } = data;
  const dias = pend.certificado_dias;
  return [
    cp && {
      chave: "vencidas", texto: "Contas vencidas", qtd: cp.vencidas_qtd, icone: AlertTriangle, alerta: true,
      href: "/financeiro/contas-pagar", abrir: "Abrir Contas a pagar",
      explicacao: `${brl(cp.vencidas_valor)} vencido e não pago.`,
      lista: cp.vencidas.map((c) => ({ id: c.id, titulo: c.descricao, detalhe: `${c.fornecedor ? `${c.fornecedor} · ` : ""}venceu ${quando(diasAte(hoje, c.vencimento))}`, valor: brl(c.valor) })),
    },
    pend.pagamentos_sem_identificacao != null && {
      chave: "sem-categoria", texto: "Lançamentos sem categoria", qtd: pend.pagamentos_sem_identificacao, icone: ReceiptText,
      href: "/financeiro/lancamentos?situacao=sem_identificacao", abrir: "Classificar em Lançamentos",
      explicacao: "Pagamentos sem categoria e sem nota vinculada. Classificar deixa o \"Para onde foi o dinheiro\" certo.",
    },
    pend.nfe_sem_entrada != null && {
      chave: "nfe-sem-entrada", texto: "NF-e sem entrada no estoque", qtd: pend.nfe_sem_entrada, icone: FileWarning,
      href: "/fiscal/notas", abrir: "Abrir Notas recebidas", explicacao: "NF-e recebidas e autorizadas que ainda não deram entrada no estoque.",
    },
    pend.nfe_so_resumo != null && {
      chave: "nfe-so-resumo", texto: "NF-e só com resumo", qtd: pend.nfe_so_resumo, icone: FileWarning,
      href: "/fiscal/notas", abrir: "Abrir Notas recebidas", explicacao: "NF-e que chegaram só com o resumo: falta pedir o XML.",
    },
    est.abaixo_minimo != null && {
      chave: "insumos", texto: "Insumos abaixo do mínimo", qtd: est.abaixo_minimo.length, icone: PackageX, alerta: true,
      href: "/insumos?abaixo=1", abrir: "Abrir Insumos", explicacao: "Insumos com estoque abaixo do mínimo cadastrado.",
      lista: est.abaixo_minimo.map((i) => ({ id: i.id, titulo: i.nome, detalhe: `tem ${num(i.estoque)} ${i.unidade || ""} · mínimo ${num(i.minimo)}` })),
    },
    dias != null && dias <= 45 && {
      chave: "certificado", texto: dias < 0 ? "Certificado digital vencido" : "Certificado digital vence em", qtd: 1,
      rotuloQtd: dias < 0 ? `há ${-dias} d` : `${dias} dias`, icone: ShieldCheck, alerta: dias <= 15,
      href: "/fiscal/certificado", abrir: "Abrir Certificado",
      explicacao: dias < 0 ? "Sem certificado válido a emissão e a busca de notas param. Renove e envie o novo arquivo." : `O certificado digital vence em ${dias} dias. Renove antes para não parar as notas.`,
    },
  ].filter(Boolean);
}

function Carregando() {
  return (
    <div className="space-y-5" data-testid="dashboard-carregando">
      <PageHeader title="Dashboard" subtitle="Carregando o painel…" />
      <Skeleton className="h-14 w-full rounded-2xl" />
      <SkeletonKpis n={5} />
      <div className="grid gap-4 xl:grid-cols-3">
        <Skeleton className="h-80 rounded-2xl xl:col-span-2" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [mes, setMes] = useState(null);
  const { data, error, reload } = useResource("/painel", mes ? { mes } : undefined);

  const sparkSaldo = useMemo(() => (data?.bancos ? data.bancos.saldo_diario.slice(-30).map((p) => p.saldo) : []), [data]);
  if (error && !data) {
    return (
      <div className="space-y-5">
        <PageHeader title="Dashboard" subtitle="Visão geral da Forma Home" />
        <EstadoErro erro={error} onTentar={reload} />
      </div>
    );
  }
  if (!data) return <Carregando />;

  // cada bloco só chega se o usuário tem acesso à aba de onde ele vem (null = sem acesso)
  const atual = data.mes;
  const corrente = data.hoje.slice(0, 7);
  const escolhido = mes || atual;
  const carregando = escolhido !== atual && !error; // o mês novo ainda não chegou: quadros do mês brilham
  const { bancos, mes_atual: mm, contas_pagar: cp, estoque: est, pendencias: pend } = data;
  const verCustos = !!est.por_mes;
  const contasOrd = bancos ? [...bancos.contas].sort((a, b) => b.saldo - a.saldo).map((c) => ({ nome: c.nome, valor: c.saldo })) : [];
  const projecao = cp?.projecao || null;
  const projFinal = projecao?.at(-1)?.saldo ?? 0;
  const primeiroNeg = projecao ? projecao.find((p) => p.saldo < 0) : null;
  const gotas = bancos && projecao ? gotasDaProjecao(bancos.saldo_total, projecao, cp.vencidas, cp.proximos_7_dias) : [];
  const temCustos = verCustos && est.por_mes.some((x) => x.cmv || x.perdas || x.consumo);
  const verPendencias = !!cp || pend.pagamentos_sem_identificacao != null || pend.nfe_sem_entrada != null || est.abaixo_minimo != null || pend.certificado_dias != null;
  const nada = !bancos && !cp && !verCustos && !verPendencias;
  const temMes = !!bancos || verCustos; // sem nenhum quadro do mês, o seletor não aparece
  const fluxo = data.fluxo || [];
  const anterior = fluxo.length > 1 ? fluxo[fluxo.length - 2] : null;
  const saldo30 = bancos && bancos.saldo_diario.length > 30 ? bancos.saldo_diario[bancos.saldo_diario.length - 31].saldo : null;
  const difSaldo = saldo30 != null ? bancos.saldo_total - saldo30 : null;
  const seloMes = <Selo mes={atual} carregando={carregando} />;
  const seloAgora = <Selo />;
  const escolher = (c) => setMes(c);

  return (
    <div className="space-y-5">
      <PageHeader title="Dashboard"
        subtitle={<>Hoje, {diaLongo(data.hoje)}{temMes && <> · quadros do mês: <b className="font-semibold text-neutro-700" data-testid="mes-atual">{nomeMes(atual)}</b></>}</>}>
        {temMes && <SeletorMes mes={escolhido} corrente={corrente} onChange={escolher} carregando={carregando} />}
      </PageHeader>

      {error && <EstadoErro compacto erro={error} onTentar={reload} />}

      {nada && (
        <EstadoVazio icone={LayoutDashboard} titulo="Nenhum quadro liberado" testid="dashboard-vazio"
          texto="Os quadros do Dashboard dependem das áreas liberadas para o seu usuário (Financeiro, Insumos, CMV, Fiscal). Nenhuma delas está liberada." />
      )}

      {/* Faixa do topo: o que pede ação */}
      {verPendencias && <PrecisaDeVoce itens={montarPendencias(data)} />}

      {/* Números principais: "agora" (saldo, a pagar) e do mês (entradas, saídas, resultado) */}
      {(bancos || cp) && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {bancos && (
            <>
              <Kpi indice={0} label="Saldo nos bancos" valor={bancos.saldo_total} icon={Landmark} negativo={bancos.saldo_total < 0} testid="kpi-saldo" selo={seloAgora}
                detalhe={`c/ corrente: ${brlC(bancos.saldo_corrente)}`}
                lado={<Sparkline valores={sparkSaldo} largura={72} altura={26} />}
                rodape={difSaldo != null && Math.abs(difSaldo) >= 0.01 && (
                  <span className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-semibold tnum ${difSaldo > 0 ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`} data-testid="kpi-saldo-30d">
                    {difSaldo > 0 ? "▲" : "▼"} {brlC(Math.abs(difSaldo))} <span className="ml-1 font-normal opacity-80">em 30 dias</span>
                  </span>
                )} />
              <Kpi indice={1} label="Entradas" valor={mm.entradas} icon={ArrowDownCircle} detalhe="sem transferências" testid="kpi-entradas" selo={seloMes} carregando={carregando}
                lado={<MiniBarras valores={fluxo.map((x) => x.entradas)} cor={COR.entradas} testid="kpi-entradas-6m" />}
                rodape={anterior && <Comparacao atual={mm.entradas} anterior={anterior.entradas} mesAnterior={anterior.mes} testid="kpi-entradas-comparacao" />} />
              <Kpi indice={2} label="Saídas" valor={mm.saidas} icon={ArrowUpCircle} detalhe="sem aplicações" testid="kpi-saidas" selo={seloMes} carregando={carregando}
                lado={<MiniBarras valores={fluxo.map((x) => x.saidas)} cor={COR.saidas} testid="kpi-saidas-6m" />}
                rodape={anterior && <Comparacao atual={mm.saidas} anterior={anterior.saidas} mesAnterior={anterior.mes} bomSobe={false} testid="kpi-saidas-comparacao" />} />
              <Kpi indice={3} label="Resultado" valor={mm.resultado} icon={Scale} negativo={mm.resultado < 0} detalhe="entradas − saídas · margem no anel" testid="kpi-resultado" selo={seloMes} carregando={carregando}
                lado={<AnelMargem resultado={mm.resultado} entradas={mm.entradas} testid="kpi-resultado-margem" />}
                rodape={anterior && <Comparacao atual={mm.resultado} anterior={anterior.resultado} mesAnterior={anterior.mes} testid="kpi-resultado-comparacao" />} />
            </>
          )}
          {cp && (
            <Kpi indice={4} label="A pagar em 7 dias" valor={cp.total_7_dias} icon={CalendarClock} testid="kpi-7dias" selo={seloAgora}
              detalhe={cp.vencidas_qtd ? <span className="text-red-600 font-medium">+ {brl(cp.vencidas_valor)} vencido</span> : `${cp.proximos_7_dias.length} conta(s)`} />
          )}
        </div>
      )}

      {/* Linha do tempo única do caixa + saldo por conta */}
      {bancos && (
        <div className="grid gap-4 xl:grid-cols-3">
          <Painel className="xl:col-span-2 animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-500" style={{ animationDelay: "120ms" }}
            testid="painel-linha-tempo" selo={seloAgora}
            titulo={projecao ? "Caixa: 90 dias reais e 30 previstos" : "Saldo bancário — últimos 90 dias"}
            subtitulo={projecao
              ? "Soma de todas as contas, inclusive aplicações. A parte tracejada desconta as contas a pagar em aberto (as vencidas saem hoje). Não inclui vendas futuras."
              : "Soma de todas as contas, inclusive aplicações, ao fim de cada dia"}
            acao={projecao ? (
              <div className="text-right shrink-0" data-testid="projecao-30-dias">
                <div className="text-xs text-neutro-500">em 30 dias</div>
                <div className={`text-sm font-semibold tnum ${projFinal < 0 ? "text-red-600" : ""}`}>{brl(projFinal)}</div>
              </div>
            ) : <LinkVer href="/financeiro/lancamentos">Lançamentos</LinkVer>}>
            <div data-testid="grafico-saldo">
              <LinhaTempoCaixa passado={bancos.saldo_diario} projecao={projecao} gotas={gotas} />
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <Legenda itens={[["Real", COR.saldo], ...(projecao ? [["Previsto (tracejado)", "#9DAEE8"], ["Vencimentos", COR.saidas]] : [])]} />
              {projecao && <LinkVer href="/financeiro/contas-pagar">Contas a pagar</LinkVer>}
            </div>
            {primeiroNeg && (
              <p className="mt-2 text-xs text-red-700 flex items-center gap-1.5" data-testid="aviso-negativo">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                Sem novas entradas, o saldo fica negativo a partir de {primeiroNeg.data === data.hoje ? "hoje" : diaMes(primeiroNeg.data)}.
              </p>
            )}
          </Painel>
          <Painel titulo="Saldo por conta" selo={seloAgora} className="animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-500" style={{ animationDelay: "180ms" }}>
            <BarrasHorizontais itens={contasOrd} testid="saldo-contas" vazio="Nenhuma conta cadastrada." />
            <div className="mt-4 border-t pt-3 flex justify-between text-sm">
              <span className="text-neutro-500">Total</span>
              <span className={`font-semibold tnum ${bancos.saldo_total < 0 ? "text-red-600" : ""}`}>{brl(bancos.saldo_total)}</span>
            </div>
          </Painel>
        </div>
      )}

      {/* Fluxo (do mês) + vencimentos (agora) */}
      {(bancos || cp) && (
        <div className="grid gap-4 xl:grid-cols-5">
          {bancos && (
            <Painel className={`${cp ? "xl:col-span-3" : "xl:col-span-5"} animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-500`} style={{ animationDelay: "220ms" }}
              titulo={`Fluxo de caixa — 6 meses até ${nomeMes(atual)}`} subtitulo="Abaixo de cada mês: o resultado (entradas − saídas)" selo={seloMes} carregando={carregando}
              acao={<Legenda itens={[["Entradas", COR.entradas], ["Saídas", COR.saidas]]} />}>
              <GraficoFluxo meses={fluxo} testid="grafico-fluxo" />
            </Painel>
          )}
          {cp && (
            <Painel className={`${bancos ? "xl:col-span-2" : "xl:col-span-5"} animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-500`} style={{ animationDelay: "260ms" }}
              titulo="Contas a pagar — próximos 7 dias" subtitulo={`Total: ${brl(cp.total_7_dias)}`} selo={seloAgora} acao={<LinkVer href="/financeiro/contas-pagar" />}>
              {(() => {
                // mostra no máximo 4 contas (vencidas primeiro); o resto vira "+N contas", que leva a Contas a pagar
                const LIMITE = 4;
                const vencidas = cp.vencidas.slice(0, LIMITE);
                const proximas = cp.proximos_7_dias.slice(0, LIMITE - vencidas.length);
                const resto = [...cp.vencidas, ...cp.proximos_7_dias].slice(LIMITE);
                return (
                  <>
                    {vencidas.length > 0 && (
                      <div className="mb-3 rounded-xl border border-red-200 bg-red-50/60 px-3 pt-2" data-testid="vencidas-lista">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-red-700 uppercase tracking-wide">
                          <AlertTriangle className="h-3.5 w-3.5" /> Vencidas e não pagas
                        </div>
                        <ListaVencimentos itens={vencidas} hoje={data.hoje} />
                      </div>
                    )}
                    {(proximas.length > 0 || !cp.vencidas.length) && (
                      <ListaVencimentos itens={proximas} hoje={data.hoje} vazio={cp.vencidas.length ? null : "Nada vence nos próximos 7 dias."} />
                    )}
                    {resto.length > 0 && <MaisContas qtd={resto.length} valor={resto.reduce((t, c) => t + (Number(c.valor) || 0), 0)} />}
                  </>
                );
              })()}
            </Painel>
          )}
        </div>
      )}

      {/* Para onde foi o dinheiro (do mês) + estoque e CMV */}
      {(bancos || verCustos) && (
        <div className="grid gap-4 xl:grid-cols-2">
          {bancos && (
            <Painel className={`${verCustos ? "" : "xl:col-span-2"} animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-500`} style={{ animationDelay: "300ms" }}
              titulo={`Para onde foi o dinheiro — ${nomeMes(atual)}`} subtitulo="Maiores saídas por categoria (sem aplicações e transferências)" selo={seloMes} carregando={carregando}
              acao={<LinkVer href="/financeiro/lancamentos">Detalhar</LinkVer>}>
              <DespesasCategoria itens={data.despesas || []} ini={`${atual}-01`} fim={fimDoMes(atual)} />
            </Painel>
          )}
          {verCustos && (
            <Painel className={`${bancos ? "" : "xl:col-span-2"} animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-500`} style={{ animationDelay: "340ms" }}
              titulo="Estoque e CMV" subtitulo="Valor parado em insumos hoje e custos dos 6 meses até o mês escolhido" selo={seloMes} carregando={carregando}
              acao={<LinkVer href="/movimentacoes/cmv">CMV</LinkVer>} testid="painel-estoque">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border p-3">
                  <div className="flex items-center justify-between gap-1 text-xs text-neutro-500">Produção (vira CMV) {seloAgora}</div>
                  <div className="text-lg font-semibold tnum" data-testid="estoque-producao">{brl(est.valor_producao)}</div>
                </div>
                <div className="rounded-xl border p-3">
                  <div className="flex items-center justify-between gap-1 text-xs text-neutro-500">Uso e consumo {seloAgora}</div>
                  <div className="text-lg font-semibold tnum" data-testid="estoque-consumo">{brl(est.valor_consumo)}</div>
                </div>
              </div>
              {temCustos ? (
                <div className="mt-4">
                  <BarrasCmv meses={est.por_mes} selecionado={atual} onSelecionar={(c) => c !== atual && escolher(c)} />
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <Legenda itens={SERIES_CMV.map((s) => [s.nome, s.cor])} />
                    <span className="text-xs text-neutro-500 tnum" data-testid="cmv-mes-total">
                      {nomeMes(atual)}: CMV {brlC(est.cmv)} · perdas {brlC(est.perdas)} · consumo {brlC(est.consumo)}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="mt-4 text-xs text-neutro-500" data-testid="cmv-vazio">Ainda não há baixas de estoque registradas nos 6 meses até {nomeMes(atual)}.</p>
              )}
            </Painel>
          )}
        </div>
      )}
    </div>
  );
}
