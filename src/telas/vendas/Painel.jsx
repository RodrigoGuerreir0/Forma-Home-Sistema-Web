import { useState } from "react";
import Link from "next/link";
import { Upload, FileX2, ArrowRight, Receipt, ChevronDown } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton, SkeletonKpis } from "@/components/ui/skeleton";
import { EstadoErro, EstadoVazio } from "@/components/Estado";
import { PillSelect } from "@/components/PillSelect";
import { useResource } from "@/lib/api";
import { useSessao } from "@/lib/sessao";
import { podeEditar, podeAbrir } from "@/lib/permissoes";
import { brl } from "@/lib/format";
import { GraficoFluxo, Legenda, COR, brlC } from "@/components/graficos";
import { entrada } from "@/lib/movimento";
import { Periodo } from "./Periodo";
import { useFiltrosUrl, linkNotas } from "./useFiltrosUrl";
import { FaixaCanais } from "./FaixaCanais";
import { KpisVendas } from "./KpisVendas";
import { BarrasDias, CalendarioCalor, porSemana } from "./GraficoDias";

const num = (v) => new Intl.NumberFormat("pt-BR").format(Number(v) || 0);
const EXTRAS = { canal: "" };

function Painel_({ titulo, subtitulo, acao, children, className = "", testid }) {
  return (
    <Card className={`shadow-none min-w-0 ${className}`} data-testid={testid}>
      <CardHeader className="pb-3 flex-row flex-wrap items-start justify-between gap-3 space-y-0">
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

/** Lista com barra, em que cada linha pode levar às notas (estados). */
function ListaBarras({ itens, cor = COR.saldo, testid, vazio }) {
  if (!itens.length) return <EstadoVazio compacto titulo={vazio} />;
  const max = Math.max(1, ...itens.map((i) => i.valor));
  return (
    <div className="space-y-1" data-testid={testid}>
      {itens.map((i, k) => {
        const e = entrada(k, { passo: 30, limite: 12, de: "left-3" });
        const corpo = (
          <>
            <div className="flex justify-between gap-2 text-xs">
              <span className="truncate text-neutro-700 group-hover:text-neutro-900">{i.nome}</span>
              <span className="tnum font-medium shrink-0 text-neutro-900">{brlC(i.valor)}</span>
            </div>
            <div className="mt-1 h-2 rounded bg-neutro-100">
              <div className="h-2 rounded transition-[width] duration-700 ease-out" style={{ width: `${Math.max((i.valor / max) * 100, 0.8)}%`, background: cor }} />
            </div>
          </>
        );
        const cls = `${e.className} group block rounded-lg px-2 py-1.5 -mx-2`;
        return i.href
          ? <Link key={i.nome} href={i.href} className={`${cls} hover:bg-neutro-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400`} style={e.style} title={`Ver as notas: ${i.nome}`} data-testid={`${testid}-${i.chave}`}>{corpo}</Link>
          : <div key={i.nome} className={cls} style={e.style}>{corpo}</div>;
      })}
    </div>
  );
}

function Esqueleto() {
  return (
    <div className="space-y-5" data-testid="painel-carregando">
      <Skeleton className="h-40 w-full rounded-xl" />
      <SkeletonKpis n={5} />
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}

export default function Painel() {
  const [f, mudar] = useFiltrosUrl(EXTRAS);
  const p = { inicio: f.inicio, fim: f.fim };
  const params = { ...p, ...(f.canal && { canal: f.canal }) };
  const { data, error, reload } = useResource("/vendas/resumo", params);
  const { usuario } = useSessao();
  // atalhos só para quem pode gravar nas abas de destino; links para as notas só para quem abre a aba
  const podeImportar = podeEditar(usuario, "/vendas/importar");
  const podeNomear = podeEditar(usuario, "/vendas/notas");
  const verNotas = podeAbrir(usuario, "/vendas/notas");
  const [visao, setVisao] = useState(null);
  const [todasUf, setTodasUf] = useState(false);

  const botaoImportar = podeImportar && (
    <Button asChild variant="outline" size="sm" className="w-fit"><Link href="/vendas/importar"><Upload className="h-4 w-4" />Importar XML</Link></Button>
  );
  const regua = <Periodo valor={p} onChange={(v) => mudar(v)} fixo>{botaoImportar}</Periodo>;

  if (error && !data) return <div className="space-y-5">{regua}<EstadoErro erro={error} onTentar={reload} /></div>;
  if (!data) return <div className="space-y-5">{regua}<Esqueleto /></div>;
  if (!data.total_notas) {
    return (
      <Card className="shadow-none">
        <EstadoVazio icone={Receipt} titulo="Nenhuma nota de venda importada ainda."
          texto={podeImportar ? "Baixe os XMLs das notas na UpSeller e importe aqui para ver o painel de vendas." : undefined}
          acao={podeImportar && <Button asChild><Link href="/vendas/importar"><Upload className="h-4 w-4" />Importar XML</Link></Button>} />
      </Card>
    );
  }

  // resposta antiga enquanto chega a nova: deixa um pouco apagado
  const atrasado = data.periodo?.inicio !== f.inicio || data.periodo?.fim !== f.fim || (data.canal || "") !== (f.canal || "");
  const t = data.totais;
  const nDias = data.por_dia.length;
  const visaoDias = visao || (nDias > 62 ? "calendario" : "barras");
  const hrefNotas = verNotas ? (extra = {}) => linkNotas({ ...p, canal: f.canal, ...extra }) : null;
  const hrefDia = hrefNotas && ((d) => hrefNotas({ inicio: d.data, fim: d.fim || d.data }));
  const nomeCanal = f.canal && (data.por_canal.find((c) => (c.cnpj || "direta") === f.canal)?.nome || "canal escolhido");
  const ufs = data.por_uf.map((u) => ({ nome: u.uf, chave: u.uf, valor: u.valor, href: hrefNotas && hrefNotas({ uf: u.uf, tipo: "venda" }) }));

  return (
    <div className="space-y-5">
      {regua}

      <div className={`space-y-5 transition-opacity duration-300 ${atrasado ? "opacity-60" : ""}`} aria-busy={atrasado}>
        {error && <EstadoErro compacto erro={error} onTentar={reload} />}

        <FaixaCanais canais={data.por_canal} selecionado={f.canal} onSelecionar={(c) => mudar({ canal: c })} semCanal={data.sem_canal}
          hrefNotas={hrefNotas} hrefNomear={podeNomear ? "/vendas/notas#canais" : null} />

        {f.canal && (
          <p className="text-sm text-neutro-600 animate-in fade-in slide-in-from-top-2 duration-300" data-testid="painel-filtro-canal">
            Mostrando só <b className="text-neutro-900">{nomeCanal}</b>.{" "}
            <button type="button" className="text-brand-700 hover:underline" onClick={() => mudar({ canal: "" })}>Ver todos os canais</button>
          </p>
        )}

        <KpisVendas t={t} anterior={data.anterior} dias={data.por_dia} />

        {(t.canceladas.qtd > 0 || t.outras.qtd > 0) && (
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-neutro-500">
            {t.canceladas.qtd > 0 && (
              hrefNotas
                ? <Link href={hrefNotas({ situacao: "cancelada" })} className="inline-flex items-center gap-1.5 hover:text-neutro-800 hover:underline"><FileX2 className="h-3.5 w-3.5" />{num(t.canceladas.qtd)} nota(s) cancelada(s) ou estornada(s) ({brl(t.canceladas.valor)}) fora dos totais</Link>
                : <span className="inline-flex items-center gap-1.5"><FileX2 className="h-3.5 w-3.5" />{num(t.canceladas.qtd)} nota(s) cancelada(s) ou estornada(s) ({brl(t.canceladas.valor)}) fora dos totais</span>
            )}
            {t.outras.qtd > 0 && <span>{num(t.outras.qtd)} nota(s) que não são venda nem devolução (remessa, bonificação etc.): {brl(t.outras.valor)}</span>}
          </div>
        )}

        <Painel_ titulo={nDias > 62 && visaoDias === "barras" ? "Vendas por semana" : visaoDias === "calendario" ? "Calendário de vendas" : "Vendas por dia"}
          subtitulo={visaoDias === "calendario" ? "Cada quadrado é um dia: quanto mais escuro, mais vendeu" : `Valor das notas de venda e de devolução${hrefNotas ? ". Clique para ver as notas" : ""}`}
          testid="painel-dias"
          acao={
            <div className="flex flex-wrap items-center gap-3">
              {visaoDias === "barras" && <Legenda itens={[["Vendas", COR.entradas], ["Devoluções", COR.saidas]]} />}
              {nDias > 31 && (
                <PillSelect tamanho="sm" rotulo="Forma de ver os dias" testid="vendas-visao" className="w-48" valor={visaoDias} onChange={setVisao}
                  opcoes={[{ valor: "barras", label: "Barras" }, { valor: "calendario", label: "Calendário" }]} />
              )}
            </div>
          }>
          {visaoDias === "calendario"
            ? <CalendarioCalor dias={data.por_dia} href={hrefDia} testid="calendario-vendas" />
            : <BarrasDias dias={nDias > 62 ? porSemana(data.por_dia) : data.por_dia} href={hrefDia} testid="grafico-vendas-dia" />}
        </Painel_>

        <div className="grid gap-4 xl:grid-cols-5">
          <Painel_ className="xl:col-span-3" titulo="Últimos 12 meses" subtitulo={`Abaixo de cada mês: vendas − devoluções${f.canal ? ` (só ${nomeCanal})` : ""}`}
            acao={<Legenda itens={[["Vendas", COR.entradas], ["Devoluções", COR.saidas]]} />}>
            <GraficoFluxo meses={data.por_mes} rotulos={["Vendas", "Devoluções", "Líquido"]} testid="grafico-vendas-mes" />
          </Painel_>
          <Painel_ className="xl:col-span-2" titulo="Vendas por estado" subtitulo={`Destino das notas de venda${hrefNotas ? ". Clique para ver as notas" : ""}`}>
            <ListaBarras itens={todasUf ? ufs : ufs.slice(0, 8)} testid="vendas-uf" vazio="Sem vendas no período." />
            {ufs.length > 8 && (
              <button type="button" onClick={() => setTodasUf((x) => !x)} className="mt-2 inline-flex items-center gap-1 text-xs text-brand-700 hover:underline" data-testid="vendas-uf-todos">
                {todasUf ? "Mostrar só os 8 maiores" : `+ ${ufs.length - 8} estados`}
                <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-300 ${todasUf ? "rotate-180" : ""}`} />
              </button>
            )}
          </Painel_>
        </div>

        <Painel_ titulo="Produtos mais vendidos" subtitulo={`Por valor nas notas de venda do período${hrefNotas ? ". Clique para ver as notas do produto" : ""}`} testid="vendas-produtos">
          {!data.produtos.length ? <EstadoVazio compacto titulo="Sem vendas no período." /> : (
            <div className="text-sm">
              <div className="grid grid-cols-[minmax(0,1fr)_3rem_6.5rem] sm:grid-cols-[minmax(0,1fr)_5rem_8rem] gap-2 border-b pb-1.5 text-xs text-neutro-500">
                <span>Produto</span><span className="text-right">Qtd.</span><span className="text-right">Valor</span>
              </div>
              {data.produtos.map((x, k) => {
                const e = entrada(k, { passo: 35, limite: 10 });
                const max = data.produtos[0].valor || 1;
                const linha = (
                  <>
                    <span className="relative min-w-0">
                      <span className="block truncate" title={x.nome}>{x.nome}</span>
                      <span className="mt-1 block h-1 rounded bg-neutro-100"><span className="block h-1 rounded bg-brand-300 transition-[width] duration-700" style={{ width: `${(x.valor / max) * 100}%` }} /></span>
                    </span>
                    <span className="text-right tnum">{num(x.quantidade)}</span>
                    <span className="text-right tnum font-medium">{brl(x.valor)}</span>
                  </>
                );
                const cls = `${e.className} grid grid-cols-[minmax(0,1fr)_3rem_6.5rem] sm:grid-cols-[minmax(0,1fr)_5rem_8rem] items-center gap-2 border-b last:border-0 py-2`;
                return hrefNotas
                  ? <Link key={x.nome} href={hrefNotas({ produto: x.nome, tipo: "venda" })} style={e.style} data-testid={`produto-${k}`}
                      className={`${cls} -mx-2 px-2 rounded-lg hover:bg-neutro-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400`}>{linha}</Link>
                  : <div key={x.nome} className={cls} style={e.style}>{linha}</div>;
              })}
            </div>
          )}
        </Painel_>

        {hrefNotas && (
          <div className="flex justify-end">
            <Link href={hrefNotas()} className="text-sm text-brand-700 hover:underline inline-flex items-center gap-1" data-testid="ver-notas-periodo">
              Ver as notas do período <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
