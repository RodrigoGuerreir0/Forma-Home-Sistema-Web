import { useMemo } from "react";
import Link from "next/link";
import { Boxes, Printer, TrendingUp, AlertTriangle, Plus, Minus, Hourglass } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Contador } from "@/components/Contador";
import { EstadoErro, EstadoVazio } from "@/components/Estado";
import { SkeletonKpis, SkeletonLinhas } from "@/components/ui/skeleton";
import { useResource } from "@/lib/api";
import { useSessao } from "@/lib/sessao";
import { podeEditar } from "@/lib/permissoes";
import { entrada } from "@/lib/movimento";
import { BarrasDiarias, BarrasHorizontais, Legenda, COR } from "@/components/graficos";
import { num, Bolinha } from "./comum";
import { MatrizEstoque, ALERTA_DIAS, emAlerta, textoCobertura, linkPara } from "./MatrizEstoque";

function Kpi({ label, valor, detalhe, icon: Icon, alerta, i = 0, testid }) {
  const e = entrada(i, { passo: 60 });
  return (
    <Card className={`shadow-none min-w-0 ${e.className}`} style={e.style} data-testid={testid}>
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-neutro-500 uppercase tracking-wide leading-tight">{label}</span>
          <Icon className={`h-4 w-4 shrink-0 ${alerta ? "text-red-500" : "text-neutro-400"}`} />
        </div>
        <div className="mt-2 text-2xl font-semibold tnum text-neutro-900"><Contador valor={valor} /></div>
        {detalhe && <div className="mt-1 text-xs text-neutro-500">{detalhe}</div>}
      </CardContent>
    </Card>
  );
}

/** Combinações que acabam em poucos dias, da mais urgente para a menos. */
function VaiFaltar({ itens, podeLancar }) {
  if (!itens.length) return null;
  const visiveis = itens.slice(0, 8);
  return (
    <Card className="shadow-none min-w-0 border-red-200 animate-in fade-in slide-in-from-top-2 duration-500" data-testid="vai-faltar">
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2"><Hourglass className="h-4 w-4 text-red-500" />Vai faltar em até {ALERTA_DIAS} dias</CardTitle>
        <p className="text-xs text-neutro-500">Pela média de saída (montagem/venda e uso interno) dos últimos 30 dias.</p>
      </CardHeader>
      <CardContent>
        <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {visiveis.map((i, n) => {
            const e = entrada(n, { passo: 50, de: "left-3" });
            return (
              <li key={`${i.modelo_id}|${i.cor_id}`} className={`relative rounded-xl border border-red-200 bg-red-50/50 p-3 ${e.className}`} style={e.style} data-testid="falta-item">
                <span aria-hidden className="pointer-events-none absolute inset-0 rounded-xl border-2 border-red-400 animate-pulse" />
                <div className="flex items-center gap-2 min-w-0">
                  <Bolinha hex={i.hex} className="h-3.5 w-3.5" />
                  <span className="text-sm font-medium text-neutro-900 truncate">{i.modelo} · {i.cor}</span>
                </div>
                <div className="mt-1 flex items-end justify-between gap-2">
                  <div className="text-xs text-neutro-600">
                    <b className="text-red-700">{textoCobertura(i)}</b>
                    <div className="tnum">{num(i.saldo)} em estoque · sai {String(i.saida_media_dia).replace(".", ",")}/dia</div>
                  </div>
                  {podeLancar && (
                    <Button asChild size="sm" variant="outline" className="relative h-8 shrink-0 bg-white">
                      <Link href={linkPara("lancar", i.modelo_id, i.cor_id)} data-testid="falta-lancar"><Plus className="h-3.5 w-3.5" />Lançar</Link>
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        {itens.length > visiveis.length && <p className="mt-2 text-xs text-neutro-500">e mais {itens.length - visiveis.length} combinação(ões) com a borda pulsando na matriz.</p>}
      </CardContent>
    </Card>
  );
}

export default function Estoque() {
  const { data, error, reload } = useResource("/producao/estoque");
  const { usuario } = useSessao();
  // atalhos só para quem pode gravar nas abas de destino
  const podeBaixar = podeEditar(usuario, "/producao/baixa");
  const podeLancar = podeEditar(usuario, "/producao/lancar");

  // matriz modelo x cor
  const { matriz, porChave } = useMemo(() => {
    if (!data) return {};
    const cores = new Map();
    const modelos = new Map();
    const porChave = new Map();
    for (const i of data.itens) {
      porChave.set(`${i.modelo_id}|${i.cor_id}`, i);
      if (!cores.has(i.cor_id)) cores.set(i.cor_id, { id: i.cor_id, nome: i.cor, hex: i.hex, total: 0 });
      if (!modelos.has(i.modelo_id)) modelos.set(i.modelo_id, { id: i.modelo_id, nome: i.modelo, total: 0, celulas: {} });
      modelos.get(i.modelo_id).celulas[i.cor_id] = i.saldo;
      modelos.get(i.modelo_id).total += i.saldo;
      cores.get(i.cor_id).total += i.saldo;
    }
    const cs = [...cores.values()].filter((c) => data.itens.some((i) => i.cor_id === c.id && i.saldo !== 0)).sort((a, b) => b.total - a.total);
    const ms = [...modelos.values()].filter((m) => cs.some((c) => m.celulas[c.id])).sort((a, b) => a.nome.localeCompare(b.nome));
    return { matriz: { cores: cs, modelos: ms }, porChave };
  }, [data]);

  if (error && !data) return <EstadoErro erro={error} onTentar={reload} />;
  if (!data) return <div className="space-y-5"><SkeletonKpis /><SkeletonLinhas n={6} colunas={6} /></div>;
  const t = data.totais;
  const taxaDefeito = t.produzido_7_dias ? Math.round((t.defeito_7_dias / t.produzido_7_dias) * 1000) / 10 : 0;
  const maxCel = Math.max(1, ...data.itens.map((i) => i.saldo));
  const impressoras = data.por_impressora.filter((i) => i.semana > 0).sort((a, b) => b.semana - a.semana);
  const faltando = data.itens.filter(emAlerta).sort((a, b) => a.cobertura_dias - b.cobertura_dias || b.saida_media_dia - a.saida_media_dia);

  return (
    <div className="space-y-5">
      {(podeBaixar || podeLancar) && <div className="flex flex-wrap justify-end gap-2 -mt-2">
        {podeBaixar && <Button asChild variant="outline" size="sm"><Link href="/producao/baixa"><Minus className="h-4 w-4" />Baixa de vasos</Link></Button>}
        {podeLancar && <Button asChild size="sm"><Link href="/producao/lancar"><Plus className="h-4 w-4" />Lançar produção</Link></Button>}
      </div>}

      <div className="grid gap-3 sm:gap-4 grid-cols-2 xl:grid-cols-4">
        <Kpi i={0} label="Vasos prontos em estoque" valor={t.saldo} icon={Boxes} detalhe={`${data.itens.filter((i) => i.saldo > 0).length} combinações de modelo e cor`} testid="kpi-saldo" />
        <Kpi i={1} label="Impressos hoje" valor={t.produzido_hoje} icon={Printer} detalhe={t.baixado_hoje ? `${num(t.baixado_hoje)} saíram hoje` : "nenhuma baixa hoje"} />
        <Kpi i={2} label="Média por dia (7 dias)" valor={t.media_7_dias} icon={TrendingUp} detalhe={`${num(t.produzido_7_dias)} impressos na semana`} />
        <Kpi i={3} label="Defeitos (7 dias)" valor={t.defeito_7_dias} icon={AlertTriangle} alerta={taxaDefeito >= 5}
          detalhe={t.produzido_7_dias ? `${String(taxaDefeito).replace(".", ",")}% do que foi impresso` : "sem produção na semana"} />
      </div>

      <VaiFaltar itens={faltando} podeLancar={podeLancar} />

      <Card className="shadow-none min-w-0">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Saldo por modelo e cor</CardTitle>
          <p className="text-xs text-neutro-500">
            Quanto mais escura a célula, mais vasos prontos.{(podeLancar || podeBaixar) && " Clique numa célula para lançar ou baixar já preenchido."}
            {faltando.length > 0 && <> Borda <span className="text-red-600 font-medium">vermelha pulsando</span>: acaba em até {ALERTA_DIAS} dias.</>}
          </p>
        </CardHeader>
        <CardContent>
          {!matriz.modelos.length ? (
            <EstadoVazio icone={Boxes} titulo="Nenhum vaso em estoque" texto="Os vasos aparecem aqui quando a produção é lançada."
              acao={podeLancar && <Button asChild size="sm"><Link href="/producao/lancar"><Plus className="h-4 w-4" />Lançar produção</Link></Button>} />
          ) : (
            <MatrizEstoque matriz={matriz} itemDe={(m, c) => porChave.get(`${m}|${c}`)} maxCel={maxCel} total={t.saldo} podeLancar={podeLancar} podeBaixar={podeBaixar} />
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-5">
        <Card className="shadow-none min-w-0 xl:col-span-3">
          <CardHeader className="pb-3 flex-row items-start justify-between gap-3 space-y-0">
            <div>
              <CardTitle className="text-base">Produção dos últimos 14 dias</CardTitle>
              <p className="text-xs text-neutro-500 mt-1">Vasos impressos e perdidos por defeito em cada dia</p>
            </div>
            <Legenda itens={[["Impressos", COR.saldo], ["Defeito", COR.saidas]]} />
          </CardHeader>
          <CardContent>
            <BarrasDiarias dias={data.dias} series={[{ chave: "produzido", nome: "Impressos", cor: COR.saldo }, { chave: "defeito", nome: "Defeito", cor: COR.saidas }]} testid="grafico-producao" />
          </CardContent>
        </Card>
        <Card className="shadow-none min-w-0 xl:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Produção por impressora (7 dias)</CardTitle>
            <p className="text-xs text-neutro-500 mt-1">Só aparece quando a impressora é informada no lançamento</p>
          </CardHeader>
          <CardContent>
            <BarrasHorizontais itens={impressoras.map((i) => ({ nome: `${i.nome}${i.hoje ? ` · hoje ${i.hoje}` : ""}`, valor: i.semana }))}
              fmt={(v) => `${num(v)} vasos`} vazio="Nenhuma produção com impressora informada nos últimos 7 dias." testid="por-impressora" />
            {data.sem_impressora_7_dias > 0 && <p className="mt-3 text-xs text-neutro-500">+ {num(data.sem_impressora_7_dias)} vaso(s) lançados sem impressora.</p>}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
