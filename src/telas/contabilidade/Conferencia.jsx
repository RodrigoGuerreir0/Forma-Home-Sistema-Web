import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2, ChevronDown, PartyPopper } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton, SkeletonLinhas } from "@/components/ui/skeleton";
import { EstadoErro } from "@/components/Estado";
import { Anel } from "@/components/Anel";
import { Contador } from "@/components/Contador";
import { COR } from "@/components/graficos";
import { useResource } from "@/lib/api";
import { brl, dataBR, hojeISO } from "@/lib/format";
import { entrada } from "@/lib/movimento";
import { Paginacao, usePaginacao } from "@/components/Paginacao";
import { PeriodoContabil, usePeriodoContabil, nomeMes, somaMeses, useTopoAoPaginar } from "./comum";
import { MapaTarifas, alertaTarifa } from "./MapaTarifas";

/** Barras lado a lado para comparar valores (crescem ao aparecer). */
function Comparadas({ itens, testid }) {
  const [pronto, setPronto] = useState(false);
  useEffect(() => { const t = setTimeout(() => setPronto(true), 60); return () => clearTimeout(t); }, []);
  const max = Math.max(1, ...itens.map((i) => Math.abs(i.valor)));
  return (
    <div className="space-y-2" data-testid={testid}>
      {itens.map((i, k) => (
        <div key={i.rotulo} className="grid grid-cols-[7.5rem_1fr_auto] items-center gap-2 text-xs">
          <span className="text-neutro-600">{i.rotulo}</span>
          <div className="h-3 rounded-full bg-neutro-100 overflow-hidden">
            <div className="h-full rounded-full transition-[width] duration-700 ease-out" style={{ width: pronto ? `${(Math.abs(i.valor) / max) * 100}%` : "0%", background: i.cor, transitionDelay: `${k * 120}ms` }} />
          </div>
          <b className={`tnum text-right ${i.valor < 0 ? "text-red-600" : "text-neutro-900"}`}>{brl(i.valor)}</b>
        </div>
      ))}
    </div>
  );
}

/** Clientes com saldo a receber: cresce com as vendas diretas, então é paginado. */
function ClientesSaldo({ clientes }) {
  const pag = usePaginacao(clientes, { chave: "contab.conferencia.clientes", padrao: 10 });
  const topo = useTopoAoPaginar(pag.pagina);
  return (
    <div ref={topo} className="space-y-2 scroll-mt-20" data-testid="conf-clientes">
      {pag.visiveis.map((c) => <div key={c.conta} className="flex justify-between text-sm"><span>{c.nome}</span><span className="tnum font-medium">{brl(c.saldo)}</span></div>)}
      {/* poucos clientes: sem rodapé (só aparece se houver mais de uma página ou mais que o menor tamanho) */}
      {(pag.paginas > 1 || clientes.length > 10) && <Paginacao pag={pag} rotulo="clientes" testid="conf-clientes-paginacao" />}
    </div>
  );
}

/** Botão de ação direta de um ponto pendente (só navega para a tela onde se resolve). */
const Acao = ({ acao }) => (
  <Button asChild size="sm" variant={acao.forte ? "default" : "outline"} className="shrink-0" data-testid={acao.testid}>
    <Link href={acao.href}>{acao.texto}<ArrowRight className="h-4 w-4" /></Link>
  </Button>
);

function Ponto({ item, i }) {
  const e = entrada(i, { passo: 60 });
  return (
    <section className={`rounded-2xl border bg-card p-4 ${item.ok ? "" : "border-amber-200"} ${e.className}`} style={e.style} data-testid={`conf-${item.id}`} data-ok={item.ok ? "sim" : "nao"}>
      <div className="flex flex-wrap items-start gap-3">
        <span className={`grid place-items-center h-8 w-8 shrink-0 rounded-xl ${item.ok ? "bg-green-50 text-green-600" : "bg-amber-50 text-amber-600"}`}>
          {item.ok ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
        </span>
        <div className="flex-1 min-w-[12rem]">
          <h3 className="text-sm font-semibold text-neutro-900">{item.titulo}</h3>
          <p className={`text-xs font-medium ${item.ok ? "text-green-700" : "text-amber-700"}`}>{item.status}</p>
        </div>
        {!item.ok && item.acao && <Acao acao={{ ...item.acao, forte: true }} />}
        {item.ok && item.acao && item.acaoSempre && <Acao acao={item.acao} />}
      </div>
      <div className="mt-3 text-sm text-neutro-700 space-y-2">{item.corpo}</div>
    </section>
  );
}

export default function Conferencia() {
  const [p, setP] = usePeriodoContabil();
  const { data, error, reload } = useResource("/contabil/conferencia", p);
  const [verOk, setVerOk] = useState(false);
  const cab = <PeriodoContabil valor={p} onChange={setP} />;
  if (error && !data) return <div className="space-y-4">{cab}<EstadoErro erro={error} onTentar={reload} /></div>;
  if (!data) return <div className="space-y-4">{cab}<Skeleton className="h-20 w-full rounded-2xl" /><SkeletonLinhas n={5} colunas={3} /></div>;

  const mesCorrente = hojeISO().slice(0, 7);
  const mesProvisorio = p.fim.slice(0, 7) === mesCorrente ? mesCorrente : null;
  const sc = data.sem_categoria.quantidade;

  // DAS: o que está a recolher deve ser só dos meses ainda não vencidos (vence dia 20 do mês seguinte), na data final do período
  const dasMeses = data.simples.meses.filter((d) => d.mes <= p.fim.slice(0, 7));
  const naoVencido = dasMeses.filter((d) => somaMeses(`${d.mes}-20`, 1) >= p.fim).reduce((a, d) => a + d.das, 0);
  const aRec = data.simples.a_recolher;
  const dasOk = aRec >= -1 && aRec <= naoVencido + 1;
  const alertas = data.tarifas.filter((t) => alertaTarifa(t) && t.mes !== mesProvisorio);
  const clientes = data.clientes.filter((c) => Math.abs(c.saldo) > 1);

  const itens = [
    {
      id: "sem-categoria", titulo: "Lançamentos bancários sem categoria", ok: !sc, status: sc ? `${sc} pendente(s) · ${brl(data.sem_categoria.valor)}` : "Tudo classificado",
      acao: { href: "/financeiro/lancamentos?sem_categoria=1", texto: `Classificar ${sc} lançamento${sc === 1 ? "" : "s"}`, testid: "conf-acao-sem-categoria" },
      corpo: <p>Ficam na conta "1.1.4.99 Lançamentos bancários a classificar" (saldo {brl(data.sem_categoria.saldo_conta)}). Classifique em <Link href="/financeiro/lancamentos?sem_categoria=1" className="text-brand-700 underline">Financeiro › Lançamentos</Link> (filtro "Sem categoria").</p>,
    },
    {
      id: "transferencias", titulo: "Transferências entre contas", ok: Math.abs(data.transferencias.saldo_transito) < 1,
      status: Math.abs(data.transferencias.saldo_transito) < 1 ? "Zeradas" : `Em trânsito ${brl(data.transferencias.saldo_transito)}`,
      acao: { href: "/financeiro/lancamentos", texto: "Conferir transferências", testid: "conf-acao-transferencias" },
      corpo: <p>Transferências e aplicações passam pela conta "em trânsito" e zeram quando as duas pontas existem. Saldo diferente de zero = falta a outra ponta. Use <b>Conferir transferências</b> em Lançamentos.{data.transferencias.sem_par ? ` ${data.transferencias.sem_par} lançamento(s) de transferência sem par.` : ""}</p>,
    },
    data.cartao && {
      id: "cartao", titulo: "Cartões de crédito", ok: !data.cartao.sem_categoria && data.cartao.a_pagar >= -1,
      status: data.cartao.sem_categoria ? `${data.cartao.sem_categoria} compra(s) sem categoria` : data.cartao.a_pagar < -1 ? "Pagamento maior que as compras" : "Ok",
      acao: { href: "/financeiro/cartoes", texto: data.cartao.sem_categoria ? `Classificar ${data.cartao.sem_categoria} compra${data.cartao.sem_categoria === 1 ? "" : "s"}` : "Abrir cartões", testid: "conf-acao-cartao" },
      corpo: <p>Compras do extrato do cartão viram despesa no mês da compra; o pagamento da fatura no banco baixa "2.1.3.01 Cartões de crédito a pagar" (saldo a pagar {brl(data.cartao.a_pagar)}).{data.cartao.sem_categoria ? ` ${data.cartao.sem_categoria} compra(s) sem categoria (${brl(data.cartao.sem_categoria_valor)}) ficam em "Despesas pagas com cartão (a detalhar)".` : ""} Saldo a pagar negativo indica fatura paga cujo extrato ainda não foi importado.</p>,
    },
    {
      id: "estoque", titulo: "Estoque: contábil × sistema de estoque", ok: Math.abs(data.estoque.diferenca) < 50,
      status: Math.abs(data.estoque.diferenca) < 50 ? "Batendo" : `Diferença ${brl(data.estoque.diferenca)}`,
      acao: { href: "/insumos", texto: "Conferir insumos", testid: "conf-acao-estoque" },
      corpo: (
        <>
          <Comparadas testid="conf-estoque-barras" itens={[
            { rotulo: "Contábil", valor: data.estoque.contabil, cor: COR.saldo },
            { rotulo: "Tela Insumos", valor: data.estoque.fisico, cor: COR.entradas },
          ]} />
          <p className="text-xs">Diferença: <b className={`tnum ${Math.abs(data.estoque.diferenca) >= 50 ? "text-amber-700" : "text-neutro-900"}`}>{brl(data.estoque.diferenca)}</b></p>
          <p className="text-xs text-neutro-500">Contábil = compras pagas (categorias "Estoque de Mercadoria" e frete sobre compras) + saldo de abertura − CMV − perdas. Diferenças vêm de compras ainda não pagas, notas sem entrada no estoque, estoque inicial não informado ou insumos com saldo negativo.</p>
        </>
      ),
    },
    {
      id: "das", titulo: "Simples Nacional (DAS)", ok: dasOk,
      status: aRec < -1 ? `Pago a mais ${brl(-aRec)}` : aRec > naoVencido + 1 ? `Em aberto além do mês corrente: ${brl(aRec - naoVencido)}` : `A recolher ${brl(aRec)}`,
      acao: { href: "/financeiro/lancamentos", texto: "Ver pagamentos", testid: "conf-acao-das" },
      corpo: (
        <>
          <Comparadas testid="conf-das-barras" itens={[
            { rotulo: "DAS calculado", valor: data.simples.calculado, cor: COR.saldo },
            { rotulo: "Pago no extrato", valor: data.simples.pago, cor: COR.entradas },
            { rotulo: "A recolher", valor: aRec, cor: COR.saidas },
          ]} />
          {dasMeses.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs min-w-[480px]">
                <thead><tr className="text-neutro-500 border-b"><th className="text-left font-medium py-1">Mês</th><th className="text-right font-medium py-1">Receita bruta</th><th className="text-right font-medium py-1">RBT12</th><th className="text-right font-medium py-1">Alíquota efetiva</th><th className="text-right font-medium py-1">DAS calculado</th></tr></thead>
                <tbody className="tnum">
                  {dasMeses.map((d) => (
                    <tr key={d.mes} className="border-b last:border-0" title={d.regra}>
                      <td className="py-1 capitalize">{nomeMes(d.mes)}</td><td className="py-1 text-right">{brl(d.receita)}</td><td className="py-1 text-right">{brl(d.rbt12)}</td>
                      <td className="py-1 text-right">{(d.aliquota_efetiva * 100).toFixed(2).replace(".", ",")}% <span className="text-neutro-400">(faixa {d.faixa})</span></td><td className="py-1 text-right font-medium">{brl(d.das)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="text-xs text-neutro-500">O DAS de um mês vence no dia 20 do mês seguinte. Compare com a guia do PGDAS-D: se a contabilidade usar outra base (ex.: ICMS-ST ou receitas segregadas), ajuste com o escritório.</p>
        </>
      ),
    },
    {
      id: "tarifas", titulo: "Tarifas e comissões dos marketplaces", ok: !alertas.length,
      status: alertas.length ? `${alertas.length} mês(es) fora do normal` : "Dentro do normal (15% a 35% do faturado)",
      acao: { href: "/financeiro/importar", texto: "Importar extratos", testid: "conf-acao-tarifas" },
      corpo: (
        <>
          <MapaTarifas tarifas={data.tarifas} mesProvisorio={mesProvisorio} />
          <p className="text-xs text-neutro-500">Tarifa = faturado − repasses. Percentual muito acima de 35% quase sempre significa que falta importar o extrato do banco onde aquele marketplace deposita, ou que os repasses estão sem a categoria "Receita de Venda – canal". O mês corrente é provisório (o repasse das vendas do fim do mês cai no mês seguinte) e não conta como pendência.</p>
        </>
      ),
    },
    clientes.length > 0 && {
      id: "clientes", titulo: "Clientes a receber (saldo)", ok: true, status: `${clientes.length} com saldo em aberto`,
      corpo: (
        <>
          <ClientesSaldo clientes={clientes} />
          <p className="text-xs text-neutro-500">Vendas diretas (sem marketplace) ficam a receber até a entrada correspondente no banco ser classificada.</p>
        </>
      ),
    },
  ].filter(Boolean);

  const pendentes = itens.filter((x) => !x.ok);
  const oks = itens.filter((x) => x.ok);

  return (
    <div className="space-y-4">
      {cab}
      <div className="flex flex-wrap items-center gap-4 rounded-2xl border bg-card p-4 animate-in fade-in slide-in-from-bottom-2 duration-500" data-testid="conf-resumo">
        <Anel partes={[{ valor: oks.length, cor: "stroke-green-500" }]} total={itens.length} tamanho="h-16 w-16" espessura={4} rotulo={`${oks.length} de ${itens.length} pontos ok`}>
          <span className="text-sm font-bold text-neutro-900 tnum"><Contador valor={oks.length} />/{itens.length}</span>
        </Anel>
        <div className="flex-1 min-w-[14rem]">
          <p className="text-base font-bold text-neutro-900" data-testid="conf-placar"><Contador valor={oks.length} /> de {itens.length} ok</p>
          <p className="text-sm text-neutro-500">Pontos para conferir antes de confiar no DRE e no balancete. Posição até {dataBR(p.fim)}, desde o início da contabilidade ({dataBR(data.inicio_contabilidade)}).</p>
        </div>
      </div>

      {pendentes.length === 0 && (
        <div className="flex items-center gap-3 rounded-2xl border border-green-200 bg-gradient-to-br from-green-50 to-white p-4 animate-in fade-in zoom-in-95 duration-500" data-testid="conf-tudo-ok">
          <span className="grid place-items-center h-10 w-10 rounded-xl bg-green-600 text-white motion-safe:animate-in motion-safe:spin-in-12 duration-700"><PartyPopper className="h-5 w-5" /></span>
          <p className="text-sm text-green-900"><b>Tudo certo.</b> Nenhuma pendência na conferência deste período.</p>
        </div>
      )}

      {pendentes.length > 0 && (
        <div className="space-y-3" data-testid="conf-pendentes">
          {pendentes.map((x, i) => <Ponto key={x.id} item={x} i={i} />)}
        </div>
      )}

      {oks.length > 0 && (
        <div className="rounded-2xl border border-green-200 bg-green-50/60">
          <button type="button" onClick={() => setVerOk(!verOk)} aria-expanded={verOk} data-testid="conf-oks"
            className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm text-green-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" />
            <span className="flex-1 min-w-0 truncate"><b>{oks.length} ok:</b> {oks.map((x) => x.titulo.split(":")[0].split(" (")[0]).join(" · ")}</span>
            <ChevronDown className={`h-4 w-4 shrink-0 transition-transform duration-300 ${verOk ? "rotate-180" : ""}`} />
          </button>
          <div className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${verOk ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
            <div className="overflow-hidden">
              <div className="space-y-3 px-3 pb-3">{oks.map((x, i) => <Ponto key={x.id} item={x} i={i} />)}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
