import { useState } from "react";
import Link from "next/link";
import { ShoppingBag, Undo2, Wallet, Receipt, Package, Upload, FileX2, ArrowRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useResource } from "@/lib/api";
import { useSessao } from "@/lib/sessao";
import { podeEditar } from "@/lib/permissoes";
import { brl } from "@/lib/format";
import { BarrasDiarias, BarrasHorizontais, GraficoFluxo, Legenda, COR, brlCurto, brlC } from "@/components/graficos";
import { Periodo, periodoSalvo, lembrar } from "./Periodo";

const num = (v) => new Intl.NumberFormat("pt-BR").format(Number(v) || 0);

function Kpi({ label, valor, detalhe, icon: Icon, negativo }) {
  return (
    <Card className="shadow-none min-w-0">
      <CardContent className="p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-neutro-500 uppercase tracking-wide leading-tight">{label}</span>
          <Icon className="h-4 w-4 shrink-0 text-neutro-400" />
        </div>
        <div className={`mt-2 text-2xl xl:text-xl 2xl:text-2xl font-semibold tnum ${negativo ? "text-red-600" : "text-neutro-900"}`}>{valor}</div>
        {detalhe && <div className="mt-1 text-xs text-neutro-500">{detalhe}</div>}
      </CardContent>
    </Card>
  );
}

function Painel_({ titulo, subtitulo, acao, children, className = "" }) {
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

export default function Painel() {
  const [p, setP] = useState(periodoSalvo());
  const mudar = (v) => { lembrar(v); setP(v); };
  const { data } = useResource("/vendas/resumo", p);
  const { usuario } = useSessao();
  // atalhos só para quem pode gravar nas abas de destino
  const podeImportar = podeEditar(usuario, "/vendas/importar");
  const podeNomear = podeEditar(usuario, "/vendas/notas");

  if (!data) return <p className="text-sm text-neutro-500">Carregando...</p>;
  if (!data.total_notas) {
    return (
      <Card className="shadow-none">
        <CardContent className="p-10 text-center space-y-3">
          <p className="text-neutro-700 font-medium">Nenhuma nota de venda importada ainda.</p>
          {podeImportar && <>
          <p className="text-sm text-neutro-500">Baixe os XMLs das notas na UpSeller e importe aqui para ver o painel de vendas.</p>
          <Button asChild><Link href="/vendas/importar"><Upload className="h-4 w-4" />Importar XML</Link></Button>
          </>}
        </CardContent>
      </Card>
    );
  }
  const t = data.totais;
  const muitosDias = data.por_dia.length > 62;

  return (
    <div className="space-y-5">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <Periodo valor={p} onChange={mudar} />
        {podeImportar && <Button asChild variant="outline" size="sm" className="w-fit"><Link href="/vendas/importar"><Upload className="h-4 w-4" />Importar XML</Link></Button>}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <Kpi label="Faturamento (vendas)" valor={brl(t.vendas.valor)} icon={ShoppingBag} detalhe={`${num(t.vendas.qtd)} notas de venda`} />
        <Kpi label="Devoluções" valor={brl(t.devolucoes.valor)} icon={Undo2}
          detalhe={`${num(t.devolucoes.qtd)} notas · ${String(t.taxa_devolucao).replace(".", ",")}% das vendas`} />
        <Kpi label="Receita líquida" valor={brl(t.liquido)} icon={Wallet} negativo={t.liquido < 0} detalhe="vendas − devoluções" />
        <Kpi label="Ticket médio" valor={brl(t.ticket_medio)} icon={Receipt} detalhe="valor médio por nota de venda" />
        <Kpi label="Peças vendidas" valor={num(t.pecas)} icon={Package} detalhe={t.vendas.qtd ? `${String(Math.round((t.pecas / t.vendas.qtd) * 10) / 10).replace(".", ",")} por nota` : ""} />
      </div>

      {(t.canceladas.qtd > 0 || t.outras.qtd > 0) && (
        <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-neutro-500">
          {t.canceladas.qtd > 0 && <span className="inline-flex items-center gap-1.5"><FileX2 className="h-3.5 w-3.5" />{num(t.canceladas.qtd)} nota(s) cancelada(s) ou estornada(s) ({brl(t.canceladas.valor)}) fora dos totais</span>}
          {t.outras.qtd > 0 && <span>{num(t.outras.qtd)} nota(s) que não são venda nem devolução (remessa, bonificação etc.): {brl(t.outras.valor)}</span>}
        </div>
      )}

      <Painel_ titulo={muitosDias ? "Vendas no período" : "Vendas por dia"} subtitulo="Valor das notas de venda e de devolução em cada dia"
        acao={<Legenda itens={[["Vendas", COR.entradas], ["Devoluções", COR.saidas]]} />}>
        <BarrasDiarias dias={data.por_dia} series={[{ chave: "vendas", nome: "Vendas", cor: COR.entradas }, { chave: "devolucoes", nome: "Devoluções", cor: COR.saidas }]}
          fmt={brlC} fmtEixo={brlCurto} altura={240} testid="grafico-vendas-dia" />
      </Painel_>

      <div className="grid gap-4 xl:grid-cols-5">
        <Painel_ className="xl:col-span-3" titulo="Últimos 12 meses" subtitulo="Abaixo de cada mês: vendas − devoluções"
          acao={<Legenda itens={[["Vendas", COR.entradas], ["Devoluções", COR.saidas]]} />}>
          <GraficoFluxo meses={data.por_mes} rotulos={["Vendas", "Devoluções", "Líquido"]} testid="grafico-vendas-mes" />
        </Painel_>
        <Painel_ className="xl:col-span-2" titulo="Vendas por canal" subtitulo="Pelo intermediador informado na nota"
          acao={podeNomear && <Link href="/vendas/notas#canais" className="text-xs text-brand-700 hover:underline whitespace-nowrap">Nomear canais</Link>}>
          <BarrasHorizontais itens={data.por_canal.map((c) => ({ nome: `${c.nome} · ${num(c.qtd)} notas`, valor: c.valor }))} testid="vendas-canal" vazio="Sem vendas no período." />
          {data.por_canal.some((c) => c.devolucoes) && (
            <div className="mt-4 border-t pt-3 space-y-1">
              <div className="text-xs font-medium text-neutro-500 uppercase tracking-wide">Devoluções por canal</div>
              {data.por_canal.filter((c) => c.devolucoes).map((c) => (
                <div key={c.cnpj} className="flex justify-between text-xs"><span className="text-neutro-600 truncate">{c.nome}</span><span className="tnum">{brl(c.devolucoes)}</span></div>
              ))}
            </div>
          )}
        </Painel_>
      </div>

      <div className="grid gap-4 xl:grid-cols-5">
        <Painel_ className="xl:col-span-3" titulo="Produtos mais vendidos" subtitulo="Por valor nas notas de venda do período">
          {!data.produtos.length ? <p className="text-sm text-neutro-500 py-4">Sem vendas no período.</p> : (
            <table className="w-full text-sm table-fixed">
              <thead><tr className="text-xs text-neutro-500 border-b"><th className="text-left font-medium py-1.5">Produto</th><th className="text-right font-medium py-1.5 w-12 sm:w-24">Qtd.</th><th className="text-right font-medium py-1.5 w-24 sm:w-32">Valor</th></tr></thead>
              <tbody className="tnum">
                {data.produtos.map((x) => (
                  <tr key={x.nome} className="border-b last:border-0">
                    <td className="py-1.5 pr-2 truncate" title={x.nome}>{x.nome}</td>
                    <td className="py-1.5 text-right">{num(x.quantidade)}</td>
                    <td className="py-1.5 text-right font-medium">{brl(x.valor)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Painel_>
        <Painel_ className="xl:col-span-2" titulo="Vendas por estado" subtitulo="Destino das notas de venda">
          <BarrasHorizontais itens={data.por_uf.slice(0, 8).map((u) => ({ nome: u.uf, valor: u.valor }))} testid="vendas-uf" vazio="Sem vendas no período." />
          {data.por_uf.length > 8 && <p className="mt-2 text-xs text-neutro-500">+ {data.por_uf.length - 8} estados</p>}
        </Painel_>
      </div>

      <div className="flex justify-end">
        <Link href="/vendas/notas" className="text-sm text-brand-700 hover:underline inline-flex items-center gap-1">Ver as notas do período <ArrowRight className="h-3.5 w-3.5" /></Link>
      </div>
    </div>
  );
}
