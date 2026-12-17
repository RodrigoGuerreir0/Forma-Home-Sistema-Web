import Link from "next/link";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useResource } from "@/lib/api";
import { brl, dataBR } from "@/lib/format";
import { PeriodoContabil, usePeriodoContabil, nomeMes } from "./comum";

const NOMES = { "03007331000141": "Mercado Livre", "35635824000112": "Shopee", "27415911000136": "TikTok Shop" };
const Status = ({ ok, children }) => (
  <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${ok ? "text-green-700" : "text-amber-700"}`}>
    {ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}{children}
  </span>
);

function Bloco({ titulo, status, children }) {
  return (
    <Card className="shadow-none min-w-0">
      <CardHeader className="pb-2 flex-row items-start justify-between gap-3 space-y-0"><CardTitle className="text-base">{titulo}</CardTitle>{status}</CardHeader>
      <CardContent className="text-sm space-y-2">{children}</CardContent>
    </Card>
  );
}

export default function Conferencia() {
  const [p, setP] = usePeriodoContabil();
  const { data } = useResource("/contabil/conferencia", p);
  if (!data) return <div className="space-y-4"><PeriodoContabil valor={p} onChange={setP} /><p className="text-sm text-neutro-500">Conferindo...</p></div>;
  const canais = [...new Set(data.tarifas.map((t) => t.canal))];
  const meses = [...new Set(data.tarifas.map((t) => t.mes))];
  const tarifa = (c, m) => data.tarifas.find((t) => t.canal === c && t.mes === m);

  return (
    <div className="space-y-4">
      <PeriodoContabil valor={p} onChange={setP} />
      <p className="text-sm text-neutro-500">Pontos para conferir antes de confiar no DRE e no balancete. Posição até {dataBR(p.fim)}, desde o início da contabilidade ({dataBR(data.inicio_contabilidade)}).</p>
      <div className="grid gap-4 xl:grid-cols-2">
        <Bloco titulo="Lançamentos bancários sem categoria" status={<Status ok={!data.sem_categoria.quantidade}>{data.sem_categoria.quantidade ? `${data.sem_categoria.quantidade} pendente(s)` : "Tudo classificado"}</Status>}>
          <p>Ficam na conta "1.1.4.99 Lançamentos bancários a classificar" (saldo {brl(data.sem_categoria.saldo_conta)}). Classifique em <Link href="/financeiro/lancamentos" className="text-brand-700 underline">Financeiro › Lançamentos</Link> (filtro "Sem categoria").</p>
        </Bloco>
        <Bloco titulo="Transferências entre contas" status={<Status ok={Math.abs(data.transferencias.saldo_transito) < 1}>{Math.abs(data.transferencias.saldo_transito) < 1 ? "Zeradas" : `Em trânsito ${brl(data.transferencias.saldo_transito)}`}</Status>}>
          <p>Transferências e aplicações passam pela conta "em trânsito" e zeram quando as duas pontas existem. Saldo diferente de zero = falta a outra ponta. Use <b>Conferir transferências</b> em Lançamentos.{data.transferencias.sem_par ? ` ${data.transferencias.sem_par} lançamento(s) de transferência sem par.` : ""}</p>
        </Bloco>
        {data.cartao && (
          <Bloco titulo="Cartões de crédito" status={<Status ok={!data.cartao.sem_categoria && data.cartao.a_pagar >= -1}>{data.cartao.sem_categoria ? `${data.cartao.sem_categoria} compra(s) sem categoria` : data.cartao.a_pagar < -1 ? "Pagamento maior que as compras" : "Ok"}</Status>}>
            <p>Compras do extrato do cartão viram despesa no mês da compra; o pagamento da fatura no banco baixa "2.1.3.01 Cartões de crédito a pagar" (saldo a pagar {brl(data.cartao.a_pagar)}).{data.cartao.sem_categoria ? ` ${data.cartao.sem_categoria} compra(s) sem categoria (${brl(data.cartao.sem_categoria_valor)}) ficam em "Despesas pagas com cartão (a detalhar)".` : ""} Saldo a pagar negativo indica fatura paga cujo extrato ainda não foi importado. Classifique em <Link href="/financeiro/cartoes" className="text-brand-700 underline">Financeiro › Cartões</Link>.</p>
          </Bloco>
        )}
        <Bloco titulo="Estoque: contábil × sistema de estoque" status={<Status ok={Math.abs(data.estoque.diferenca) < 50}>{Math.abs(data.estoque.diferenca) < 50 ? "Batendo" : `Diferença ${brl(data.estoque.diferenca)}`}</Status>}>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-md border p-2"><div className="text-xs text-neutro-500">Contábil</div><div className="font-semibold tnum">{brl(data.estoque.contabil)}</div></div>
            <div className="rounded-md border p-2"><div className="text-xs text-neutro-500">Tela Insumos</div><div className="font-semibold tnum">{brl(data.estoque.fisico)}</div></div>
            <div className="rounded-md border p-2"><div className="text-xs text-neutro-500">Diferença</div><div className={`font-semibold tnum ${Math.abs(data.estoque.diferenca) >= 50 ? "text-amber-700" : ""}`}>{brl(data.estoque.diferenca)}</div></div>
          </div>
          <p className="text-xs text-neutro-500">Contábil = compras pagas (categorias "Estoque de Mercadoria" e frete sobre compras) + saldo de abertura − CMV − perdas. Diferenças vêm de compras ainda não pagas, notas sem entrada no estoque, estoque inicial não informado ou insumos com saldo negativo.</p>
        </Bloco>
        <Bloco titulo="Simples Nacional (DAS)" status={<span className="text-xs text-neutro-600">A recolher: <b className="tnum">{brl(data.simples.a_recolher)}</b></span>}>
          <table className="w-full text-xs">
            <thead><tr className="text-neutro-500 border-b"><th className="text-left font-medium py-1">Mês</th><th className="text-right font-medium py-1">Receita bruta</th><th className="text-right font-medium py-1">RBT12</th><th className="text-right font-medium py-1">Alíquota efetiva</th><th className="text-right font-medium py-1">DAS calculado</th></tr></thead>
            <tbody className="tnum">
              {data.simples.meses.filter((d) => d.mes <= p.fim.slice(0, 7)).map((d) => (
                <tr key={d.mes} className="border-b last:border-0" title={d.regra}>
                  <td className="py-1 capitalize">{nomeMes(d.mes)}</td><td className="py-1 text-right">{brl(d.receita)}</td><td className="py-1 text-right">{brl(d.rbt12)}</td>
                  <td className="py-1 text-right">{(d.aliquota_efetiva * 100).toFixed(2).replace(".", ",")}% <span className="text-neutro-400">(faixa {d.faixa})</span></td><td className="py-1 text-right font-medium">{brl(d.das)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-neutro-500">Calculado: <b>{brl(data.simples.calculado)}</b> · Pago no extrato (categoria DAS): <b>{brl(data.simples.pago)}</b>. O DAS de um mês vence no dia 20 do mês seguinte. Compare com a guia do PGDAS-D: se a contabilidade usar outra base (ex.: ICMS-ST ou receitas segregadas), ajuste com o escritório.</p>
        </Bloco>
      </div>
      <Bloco titulo="Tarifas e comissões dos marketplaces (faturado − repasses)" status={<span className="text-xs text-neutro-500">Normal: 15% a 35% do faturado</span>}>
        <div className="overflow-x-auto">
          <table className="w-full text-xs min-w-[640px]">
            <thead><tr className="text-neutro-500 border-b"><th className="text-left font-medium py-1.5">Canal</th>{meses.map((m) => <th key={m} className="text-right font-medium py-1.5 capitalize">{nomeMes(m)}</th>)}</tr></thead>
            <tbody className="tnum">
              {canais.map((c) => (
                <tr key={c} className="border-b last:border-0 align-top">
                  <td className="py-1.5 font-medium text-neutro-700">{NOMES[c] || c}</td>
                  {meses.map((m) => {
                    const t = tarifa(c, m);
                    const alerta = t && t.faturado > 0 && (t.percentual > 45 || t.repasses <= 0);
                    return (
                      <td key={m} className="py-1.5 text-right" title={t ? `Faturado ${brl(t.faturado)} · Repasses ${brl(t.repasses)}` : ""}>
                        <div className={alerta ? "text-amber-700 font-medium" : ""}>{t ? brl(t.tarifa) : "–"}</div>
                        {t?.percentual != null && <div className={`text-[10px] ${alerta ? "text-amber-600" : "text-neutro-400"}`}>{String(t.percentual).replace(".", ",")}%</div>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-neutro-500">Percentual muito acima de 35% (em laranja) quase sempre significa que falta importar o extrato do banco onde aquele marketplace deposita, ou que os repasses estão sem a categoria "Receita de Venda – canal". O mês corrente é provisório (o repasse das vendas do fim do mês cai no mês seguinte).</p>
      </Bloco>
      {data.clientes.some((c) => Math.abs(c.saldo) > 1) && (
        <Bloco titulo="Clientes a receber (saldo)">
          {data.clientes.filter((c) => Math.abs(c.saldo) > 1).map((c) => (
            <div key={c.conta} className="flex justify-between text-sm"><span>{c.nome}</span><span className="tnum font-medium">{brl(c.saldo)}</span></div>
          ))}
          <p className="text-xs text-neutro-500">Vendas diretas (sem marketplace) ficam a receber até a entrada correspondente no banco ser classificada.</p>
        </Bloco>
      )}
    </div>
  );
}
