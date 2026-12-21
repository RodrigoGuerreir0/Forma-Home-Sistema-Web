import { useState } from "react";
import Link from "next/link";
import { Receipt, Package, Percent, TrendingDown, ShoppingBasket, Wallet, Info, ArrowUpRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Contador } from "@/components/Contador";
import { EstadoErro } from "@/components/Estado";
import { Skeleton, SkeletonKpis } from "@/components/ui/skeleton";
import { useResource } from "@/lib/api";
import { brl, dataBR } from "@/lib/format";
import { BarrasDiarias, COR, brlC, brlCurto, nomeMes } from "@/components/graficos";
import { entrada } from "@/lib/movimento";
import { Periodo } from "@/telas/vendas/Periodo";
import { periodoMov, lembrarMov, BotaoRelatorio, periodoAnterior, Delta } from "./comum";
import { CascataCmv } from "./CascataCmv";
import { MapaMargem } from "./MapaMargem";

const num = (v, d = 0) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: d }).format(Number(v) || 0);
const pctTxt = (v) => (v == null ? "—" : `${String(v).replace(".", ",")}%`);
const pctNum = (v) => `${num(v, 1)}%`;

function Kpi({ label, valor, detalhe, icon: Icon, destaque, delta, i, testid }) {
  const e = entrada(i, { passo: 60 });
  return (
    <Card className={`shadow-none min-w-0 rounded-2xl ${destaque ? "border-neutro-300" : ""} ${e.className}`} style={e.style}>
      <CardContent className="p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-neutro-500 uppercase tracking-wide leading-tight">{label}</span>
          <Icon className="h-4 w-4 shrink-0 text-neutro-400" />
        </div>
        <div className={`mt-2 font-semibold tnum text-neutro-900 ${destaque ? "text-3xl" : "text-2xl xl:text-xl 2xl:text-2xl"}`} data-testid={testid}>{valor}</div>
        {delta && <div className="mt-1">{delta}</div>}
        {detalhe && <div className="mt-1 text-xs text-neutro-500">{detalhe}</div>}
      </CardContent>
    </Card>
  );
}

function Bloco({ titulo, subtitulo, children, className = "", acao, testid }) {
  return (
    <Card className={`shadow-none min-w-0 rounded-2xl animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-500 ${className}`} data-testid={testid}>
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
      <div className="flex h-3 w-full gap-0.5">
        {partes.map(([n, v, c]) => <div key={n} className="rounded-[4px] transition-all duration-700" style={{ flexGrow: v, flexBasis: 0, background: c }} title={`${n}: ${brlC(v)}`} />)}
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

/** Insumos que mais pesam: clicar abre Movimentações filtradas por aquele insumo (vendas do período). */
function InsumosCmv({ itens, anterior, p }) {
  if (!itens.length) return <p className="text-sm text-neutro-500 py-6 text-center">Sem consumo no período.</p>;
  const max = Math.max(1, ...itens.map((i) => i.valor));
  return (
    <ul className="space-y-1" data-testid="cmv-insumos">
      {itens.map((i, k) => {
        const e = entrada(k, { passo: 40, de: "left-3" });
        const ant = anterior?.get(i.insumo_id);
        return (
          <li key={i.insumo_id} className={e.className} style={e.style}>
            <Link href={`/movimentacoes?insumo=${encodeURIComponent(i.insumo_id)}&tipo=baixa_venda&inicio=${p.inicio}&fim=${p.fim}`}
              onClick={() => lembrarMov(p)} data-testid={`cmv-insumo-${i.insumo_id}`} title="Ver as movimentações deste insumo"
              className="group block rounded-lg px-2 py-1.5 -mx-2 transition-colors hover:bg-neutro-50">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate text-neutro-700 group-hover:text-brand-700">{i.nome} · {num(i.quantidade, 2)} {i.unidade}</span>
                <span className="flex shrink-0 items-center gap-2">
                  {ant && <Delta compacto atual={i.valor} anterior={ant.valor} bom="neutro" fmt={brl} />}
                  <span className="tnum font-medium text-neutro-900">{brlC(i.valor)}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-neutro-300 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-brand-600" />
                </span>
              </div>
              <div className="mt-1 h-2 rounded bg-neutro-100">
                <div className="h-2 rounded transition-[width] duration-700" style={{ width: `${Math.max((i.valor / max) * 100, 0.8)}%`, background: COR.saldo }} />
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function Carregando() {
  return (
    <div className="space-y-5" data-testid="cmv-carregando">
      <SkeletonKpis n={4} />
      <div className="grid gap-4 xl:grid-cols-5">
        <div className="xl:col-span-3 rounded-2xl border bg-card p-5"><Skeleton className="h-60 w-full" /></div>
        <div className="xl:col-span-2 rounded-2xl border bg-card p-5 space-y-3"><Skeleton className="h-3 w-full" /><Skeleton className="h-32 w-full" /></div>
      </div>
    </div>
  );
}

export default function Cmv() {
  const [p, setP] = useState(periodoMov());
  const mudar = (v) => { lembrarMov(v); setP(v); };
  const ant = periodoAnterior(p);
  const { data, error, reload } = useResource("/cmv/painel", p);
  const { data: dAnt } = useResource("/cmv/painel", ant);
  const topo = (
    <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
      <Periodo valor={p} onChange={mudar} />
      <BotaoRelatorio periodo={p} />
    </div>
  );
  if (error) return <div className="space-y-5">{topo}<EstadoErro erro={error} onTentar={reload} /></div>;
  if (!data) return <div className="space-y-5">{topo}<Carregando /></div>;
  const t = data.totais;
  // o painel do período anterior só vale se for mesmo do período calculado agora
  const a = dAnt && dAnt.inicio === ant.inicio && dAnt.fim === ant.fim ? dAnt.totais : null;
  const antProd = a ? new Map(dAnt.por_produto.map((x) => [x.produto_id, x])) : null;
  const antIns = a ? new Map(dAnt.por_insumo.map((x) => [x.insumo_id, x])) : null;
  const rotAnt = `${dataBR(ant.inicio)} a ${dataBR(ant.fim)}`;

  return (
    <div className="space-y-5">
      {topo}
      <p className="-mt-2 text-xs text-neutro-500" data-testid="cmv-periodo-anterior">Comparando com {rotAnt}.</p>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[1.3fr_1fr_1fr_1fr]">
        <Kpi i={0} destaque label="CMV do período" testid="cmv-kpi-cmv" valor={<Contador valor={t.cmv} formato={brl} />} icon={Receipt}
          delta={a && <Delta atual={t.cmv} anterior={a.cmv} bom="neutro" fmt={brl} testid="cmv-delta-cmv" />}
          detalhe={`${num(t.unidades)} unidades vendidas com baixa no estoque`} />
        <Kpi i={1} label="CMV médio por unidade" testid="cmv-kpi-medio" valor={<Contador valor={t.cmv_medio} formato={brl} />} icon={Package}
          delta={a && <Delta atual={t.cmv_medio} anterior={a.cmv_medio} bom="desce" fmt={brl} testid="cmv-delta-medio" />}
          detalhe="insumos + mão de obra + corte" />
        <Kpi i={2} label="Margem bruta" testid="cmv-kpi-margem" valor={t.margem_percentual == null ? "—" : <Contador valor={t.margem_percentual} formato={pctNum} />} icon={Percent}
          delta={a && t.margem_percentual != null && a.margem_percentual != null && <Delta pp atual={t.margem_percentual} anterior={a.margem_percentual} bom="sobe" testid="cmv-delta-margem" />}
          detalhe={t.margem_bruta != null ? `${brl(t.margem_bruta)} · CMV = ${pctTxt(t.cmv_sobre_faturamento)} do faturamento` : "sem notas de venda com baixa"} />
        <Kpi i={3} label="Faturamento" testid="cmv-kpi-faturamento" valor={<Contador valor={t.faturamento_total} formato={brl} />} icon={Wallet}
          delta={a && <Delta atual={t.faturamento_total} anterior={a.faturamento_total} bom="sobe" fmt={brl} testid="cmv-delta-faturamento" />}
          detalhe={t.faturamento_com_baixa < t.faturamento_total ? `${brl(t.faturamento_com_baixa)} em notas com baixa (base da margem)` : "todas as notas deram baixa no estoque"} />
      </div>

      <Bloco titulo="Do CMV até a margem" subtitulo="Insumos + mão de obra + corte − devoluções = CMV; faturamento − CMV das vendas = margem bruta" testid="cmv-bloco-cascata">
        <CascataCmv t={t} />
      </Bloco>

      <div className="grid gap-4 xl:grid-cols-5">
        <Bloco className="xl:col-span-3" titulo="CMV dos últimos 12 meses" subtitulo="Custo das vendas em cada mês (já descontadas as devoluções)">
          <BarrasDiarias dias={data.por_mes.map((m) => ({ data: m.mes, cmv: m.cmv }))} series={[{ chave: "cmv", nome: "CMV", cor: COR.saldo }]}
            fmt={brlC} fmtEixo={brlCurto} rotuloX={nomeMes} altura={240} />
        </Bloco>
        <Bloco className="xl:col-span-2" titulo="Do que é feito o CMV" subtitulo="Composição do custo no período">
          <Composicao t={t} />
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl border p-3">
              <div className="text-xs text-neutro-500 flex items-center gap-1.5"><TrendingDown className="h-3.5 w-3.5" />Perdas de produção</div>
              <div className="font-semibold tnum mt-0.5"><Contador valor={t.perdas} formato={brl} /></div>
              {a && <Delta compacto atual={t.perdas} anterior={a.perdas} bom="desce" fmt={brl} testid="cmv-delta-perdas" />}
            </div>
            <div className="rounded-xl border p-3">
              <div className="text-xs text-neutro-500 flex items-center gap-1.5"><ShoppingBasket className="h-3.5 w-3.5" />Uso e consumo</div>
              <div className="font-semibold tnum mt-0.5"><Contador valor={t.consumo} formato={brl} /></div>
              <div className="text-[11px] text-neutro-400">despesa, fora do CMV</div>
            </div>
          </div>
        </Bloco>
      </div>

      <Bloco titulo="Mapa de margem por produto" subtitulo="Faturamento pelos itens das notas que deram baixa, ligados ao produto pelo SKU. Clique nas colunas para ordenar." testid="cmv-bloco-produtos">
        <MapaMargem itens={data.por_produto} anterior={antProd} />
      </Bloco>

      <Bloco titulo="Insumos que mais pesam no CMV" subtitulo="Custo dos insumos consumidos nas vendas do período. Clique para ver as movimentações.">
        <InsumosCmv itens={data.por_insumo.slice(0, 10)} anterior={antIns} p={p} />
      </Bloco>

      <p className="text-xs text-neutro-500 flex items-start gap-1.5">
        <Info className="h-3.5 w-3.5 mt-0.5 shrink-0" />
        CMV = insumos da ficha técnica + mão de obra + corte do isopor de cada produto vendido, menos os insumos que voltaram em devoluções. Custos pelo PEPS: cada baixa consome primeiro o estoque das notas de compra mais antigas (pela data de emissão).
        O relatório para a contabilidade traz também o inventário de insumos (saldo inicial, entradas, saídas e saldo final), as compras e todas as movimentações.
      </p>
    </div>
  );
}
