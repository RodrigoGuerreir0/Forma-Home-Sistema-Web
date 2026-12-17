import { useState } from "react";
import Link from "next/link";
import { Receipt, Package, Percent, TrendingDown, ShoppingBasket, Wallet, Info } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useResource } from "@/lib/api";
import { brl } from "@/lib/format";
import { BarrasDiarias, BarrasHorizontais, COR, brlC, brlCurto, nomeMes } from "@/components/graficos";
import { Periodo } from "@/telas/vendas/Periodo";
import { periodoMov, lembrarMov, BotaoRelatorio } from "./comum";

const num = (v, d = 0) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: d }).format(Number(v) || 0);
const pctTxt = (v) => (v == null ? "—" : `${String(v).replace(".", ",")}%`);

function Kpi({ label, valor, detalhe, icon: Icon, destaque }) {
  return (
    <Card className={`shadow-none min-w-0 ${destaque ? "border-neutro-300" : ""}`}>
      <CardContent className="p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-neutro-500 uppercase tracking-wide leading-tight">{label}</span>
          <Icon className="h-4 w-4 shrink-0 text-neutro-400" />
        </div>
        <div className={`mt-2 font-semibold tnum text-neutro-900 ${destaque ? "text-3xl" : "text-2xl xl:text-xl 2xl:text-2xl"}`}>{valor}</div>
        {detalhe && <div className="mt-1 text-xs text-neutro-500">{detalhe}</div>}
      </CardContent>
    </Card>
  );
}

function Bloco({ titulo, subtitulo, children, className = "", acao }) {
  return (
    <Card className={`shadow-none min-w-0 ${className}`}>
      <CardHeader className="pb-3 flex-row items-start justify-between gap-3 space-y-0">
        <div><CardTitle className="text-base">{titulo}</CardTitle>{subtitulo && <p className="text-xs text-neutro-500 mt-1">{subtitulo}</p>}</div>
        {acao}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function Composicao({ t }) {
  const partes = [["Insumos", t.insumos, COR.saldo], ["Mão de obra", t.mao_de_obra, COR.saidas], ["Corte do isopor", t.corte_isopor, COR.entradas]].filter(([, v]) => v > 0);
  const bruto = t.insumos + t.mao_de_obra + t.corte_isopor;
  if (!bruto) return <p className="text-sm text-neutro-500 py-4">Sem vendas com baixa no período.</p>;
  return (
    <div className="space-y-4">
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-neutro-100">
        {partes.map(([n, v, c], i) => <div key={n} className={i ? "border-l-2 border-white" : ""} style={{ width: `${(v / bruto) * 100}%`, background: c }} title={`${n}: ${brlC(v)}`} />)}
      </div>
      <table className="w-full text-sm">
        <tbody className="tnum">
          {partes.map(([n, v, c]) => (
            <tr key={n} className="border-b">
              <td className="py-2"><span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: c }} />{n}</span></td>
              <td className="py-2 text-right text-neutro-500 w-16">{num((v / bruto) * 100, 1)}%</td>
              <td className="py-2 text-right w-32">{brl(v)}</td>
            </tr>
          ))}
          {t.devolucoes > 0 && (
            <tr className="border-b text-neutro-600"><td className="py-2">(−) Insumos que voltaram em devoluções</td><td /><td className="py-2 text-right">−{brl(t.devolucoes)}</td></tr>
          )}
          <tr className="font-semibold"><td className="py-2">CMV do período</td><td /><td className="py-2 text-right">{brl(t.cmv)}</td></tr>
        </tbody>
      </table>
    </div>
  );
}

export default function Cmv() {
  const [p, setP] = useState(periodoMov());
  const mudar = (v) => { lembrarMov(v); setP(v); };
  const { data } = useResource("/cmv/painel", p);
  if (!data) return <p className="text-sm text-neutro-500">Carregando...</p>;
  const t = data.totais;
  const maxMargem = 100;

  return (
    <div className="space-y-5">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <Periodo valor={p} onChange={mudar} />
        <BotaoRelatorio periodo={p} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[1.3fr_1fr_1fr_1fr]">
        <Kpi destaque label="CMV do período" valor={brl(t.cmv)} icon={Receipt} detalhe={`${num(t.unidades)} unidades vendidas com baixa no estoque`} />
        <Kpi label="CMV médio por unidade" valor={brl(t.cmv_medio)} icon={Package} detalhe="insumos + mão de obra + corte" />
        <Kpi label="Margem bruta" valor={pctTxt(t.margem_percentual)} icon={Percent}
          detalhe={t.margem_bruta != null ? `${brl(t.margem_bruta)} · CMV = ${pctTxt(t.cmv_sobre_faturamento)} do faturamento` : "sem notas de venda com baixa"} />
        <Kpi label="Faturamento" valor={brl(t.faturamento_total)} icon={Wallet}
          detalhe={t.faturamento_com_baixa < t.faturamento_total ? `${brl(t.faturamento_com_baixa)} em notas com baixa (base da margem)` : "todas as notas deram baixa no estoque"} />
      </div>

      <div className="grid gap-4 xl:grid-cols-5">
        <Bloco className="xl:col-span-3" titulo="CMV dos últimos 12 meses" subtitulo="Custo das vendas em cada mês (já descontadas as devoluções)">
          <BarrasDiarias dias={data.por_mes.map((m) => ({ data: m.mes, cmv: m.cmv }))} series={[{ chave: "cmv", nome: "CMV", cor: COR.saldo }]}
            fmt={brlC} fmtEixo={brlCurto} rotuloX={nomeMes} altura={240} />
        </Bloco>
        <Bloco className="xl:col-span-2" titulo="Do que é feito o CMV" subtitulo="Composição do custo no período">
          <Composicao t={t} />
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-md border p-3"><div className="text-xs text-neutro-500 flex items-center gap-1.5"><TrendingDown className="h-3.5 w-3.5" />Perdas de produção</div><div className="font-semibold tnum mt-0.5">{brl(t.perdas)}</div></div>
            <div className="rounded-md border p-3"><div className="text-xs text-neutro-500 flex items-center gap-1.5"><ShoppingBasket className="h-3.5 w-3.5" />Uso e consumo</div><div className="font-semibold tnum mt-0.5">{brl(t.consumo)}</div><div className="text-[11px] text-neutro-400">despesa, fora do CMV</div></div>
          </div>
        </Bloco>
      </div>

      <Bloco titulo="CMV e margem por produto" subtitulo="Faturamento pelos itens das notas que deram baixa, ligados ao produto pelo SKU">
        {!data.por_produto.length ? <p className="text-sm text-neutro-500 py-4">Sem vendas com baixa no período. Ligue os SKUs e a data de início em <Link href="/produtos" className="text-brand-700 underline">Produtos</Link>.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[720px]">
              <thead>
                <tr className="border-b text-xs text-neutro-500">
                  <th className="text-left font-medium py-2">Produto</th><th className="text-right font-medium py-2 w-24">Unidades</th>
                  <th className="text-right font-medium py-2 w-28">CMV unit.</th><th className="text-right font-medium py-2 w-32">CMV total</th>
                  <th className="text-right font-medium py-2 w-32">Faturamento</th><th className="font-medium py-2 w-48 pl-4 text-left">Margem bruta</th>
                </tr>
              </thead>
              <tbody className="tnum">
                {data.por_produto.map((x) => (
                  <tr key={x.produto_id} className="border-b last:border-0">
                    <td className="py-2 pr-3"><div className="line-clamp-2" title={x.nome}>{x.nome}</div>{x.sku && <div className="text-[11px] text-neutro-500 font-mono">{x.sku}</div>}</td>
                    <td className="py-2 text-right">{num(x.unidades)}</td>
                    <td className="py-2 text-right">{brl(x.cmv_unitario)}</td>
                    <td className="py-2 text-right font-medium">{brl(x.cmv)}</td>
                    <td className="py-2 text-right">{x.receita ? brl(x.receita) : "—"}</td>
                    <td className="py-2 pl-4">
                      {x.margem == null ? <span className="text-neutro-400">—</span> : (
                        <div className="flex items-center gap-2">
                          <div className="h-2 flex-1 rounded bg-neutro-100"><div className="h-2 rounded" style={{ width: `${Math.max(0, Math.min(100, (x.margem / maxMargem) * 100))}%`, background: x.margem < 0 ? COR.negativo : COR.entradas }} /></div>
                          <span className={`w-12 text-right text-xs font-medium ${x.margem < 0 ? "text-red-600" : ""}`}>{pctTxt(x.margem)}</span>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Bloco>

      <Bloco titulo="Insumos que mais pesam no CMV" subtitulo="Custo dos insumos consumidos nas vendas do período">
        <BarrasHorizontais itens={data.por_insumo.slice(0, 10).map((i) => ({ nome: `${i.nome} · ${num(i.quantidade, 2)} ${i.unidade}`, valor: i.valor }))} vazio="Sem consumo no período." />
      </Bloco>

      <p className="text-xs text-neutro-500 flex items-start gap-1.5">
        <Info className="h-3.5 w-3.5 mt-0.5 shrink-0" />
        CMV = insumos da ficha técnica + mão de obra + corte do isopor de cada produto vendido, menos os insumos que voltaram em devoluções. Custos pelo PEPS: cada baixa consome primeiro o estoque das notas de compra mais antigas (pela data de emissão).
        O relatório para a contabilidade traz também o inventário de insumos (saldo inicial, entradas, saídas e saldo final), as compras e todas as movimentações.
      </p>
    </div>
  );
}
