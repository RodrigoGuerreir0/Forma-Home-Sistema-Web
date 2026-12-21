import { useEffect, useRef, useState } from "react";
import { ArrowDownRight, ArrowUpRight, ChevronRight, ChevronsDownUp, ChevronsUpDown, Info, Minus } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton, SkeletonKpis, SkeletonLinhas } from "@/components/ui/skeleton";
import { EstadoErro, EstadoVazio } from "@/components/Estado";
import { Contador } from "@/components/Contador";
import { PillSelect } from "@/components/PillSelect";
import { COR, Sparkline, brlCurto } from "@/components/graficos";
import { useResource } from "@/lib/api";
import { brl } from "@/lib/format";
import { entrada, useMenosMovimento } from "@/lib/movimento";
import { PeriodoContabil, usePeriodoContabil, periodoAnterior, rotuloPeriodo, BotaoExcel, fmt, nomeMes, pctBR } from "./comum";
import { Cascata, degrausDre } from "./Cascata";

const zero = (v) => Math.abs(Number(v) || 0) < 0.005;
const Valor = ({ v, forte }) => <span className={`tnum ${v < 0 ? "text-red-600" : "text-neutro-900"} ${forte ? "font-semibold" : ""}`}>{zero(v) ? "–" : fmt(v)}</span>;
const pctTxt = (v) => (v == null ? "" : `${String(v).replace(".", ",")}%`);

/** Conteúdo que abre e fecha animando a altura (grid-rows), usado nas linhas de detalhe da tabela. */
const Abre = ({ aberto, className = "", children }) => (
  <div className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${aberto ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
    <div className="overflow-hidden"><div className={className}>{children}</div></div>
  </div>
);

/** Variação contra o período anterior (para cima = melhor, pois todas as linhas são resultado). */
function Delta({ atual, anterior, rotulo }) {
  if (anterior == null) return <span className="text-[11px] text-neutro-400">sem período anterior para comparar</span>;
  const d = atual - anterior;
  if (zero(d)) return <span className="inline-flex items-center gap-1 text-[11px] text-neutro-500"><Minus className="h-3 w-3" />igual a {rotulo}</span>;
  const p = !zero(anterior) ? (d / Math.abs(anterior)) * 100 : null;
  const bom = d > 0;
  const Ic = bom ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`inline-flex items-center gap-0.5 text-[11px] font-semibold ${bom ? "text-green-700" : "text-red-600"}`} title={`${rotulo}: ${brl(anterior)}`}>
      <Ic className="h-3.5 w-3.5" />{p != null && Math.abs(p) < 1000 ? pctBR(Math.abs(p), 0) : brlCurto(Math.abs(d))}
      <span className="font-normal text-neutro-500">vs {rotulo}</span>
    </span>
  );
}

function Kpi({ label, valor, detalhe, anterior, rotuloAnt, i }) {
  const e = entrada(i, { passo: 60 });
  return (
    <Card className={`shadow-none min-w-0 rounded-2xl ${e.className}`} style={e.style}>
      <CardContent className="p-4">
        <div className="text-xs font-medium uppercase tracking-wide text-neutro-500">{label}</div>
        <div className={`mt-1 text-xl font-semibold ${valor < 0 ? "text-red-600" : "text-neutro-900"}`}><Contador valor={valor} formato={brl} /></div>
        {detalhe && <div className="text-xs text-neutro-500">{detalhe}</div>}
        <div className="mt-1"><Delta atual={valor} anterior={anterior} rotulo={rotuloAnt} /></div>
      </CardContent>
    </Card>
  );
}

const ABERTOS_PADRAO = { receita: true, deducao: true, custo: true, vendas: true, administrativas: true };

export default function Dre() {
  const [p, setP] = usePeriodoContabil();
  const ant = periodoAnterior(p);
  const { data, error, reload } = useResource("/contabil/dre", p);
  const { data: dAnt } = useResource("/contabil/dre", ant);
  const [abertos, setAbertos] = useState(ABERTOS_PADRAO);
  const [modo, setModo] = useState("rs");
  const [destaque, setDestaque] = useState([]);
  const menos = useMenosMovimento();
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const linha = (id) => data?.linhas.find((l) => l.id === id);
  const linhaAnt = (id) => dAnt?.linhas.find((l) => l.id === id);
  // o período anterior só vale se tiver algum movimento (antes do início da contabilidade vem tudo zerado)
  const temAnt = !!dAnt?.linhas?.some((l) => !zero(l.total));
  const rotAnt = rotuloPeriodo(ant);

  const abrirDegrau = (d) => {
    setAbertos((a) => ({ ...a, ...Object.fromEntries(d.linhas.map((id) => [id, true])) }));
    setDestaque(d.linhas);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setDestaque([]), 1800);
    requestAnimationFrame(() => document.getElementById(`dre-linha-${d.linhas[0]}`)?.scrollIntoView({ behavior: menos ? "auto" : "smooth", block: "center" }));
  };
  const comDetalhe = data ? data.linhas.filter((l) => l.tipo !== "total" && l.detalhes.length > 0) : [];
  const tudoAberto = comDetalhe.length > 0 && comDetalhe.every((l) => abertos[l.id]);

  const cabecalho = (
    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
      <PeriodoContabil valor={p} onChange={setP} />
      <BotaoExcel p={p} />
    </div>
  );
  if (error && !data) return <div className="space-y-4">{cabecalho}<EstadoErro erro={error} onTentar={reload} /></div>;
  if (!data) return <div className="space-y-4">{cabecalho}<SkeletonKpis /><Skeleton className="h-64 w-full rounded-2xl" /><SkeletonLinhas n={8} colunas={5} /></div>;

  const rl = linha("receita_liquida");
  const degraus = degrausDre(linha);
  const semMovimento = data.linhas.every((l) => zero(l.total));
  const serie = (l) => data.meses.map((m) => l.meses[m] || 0);

  // célula de mês conforme o modo: R$, % da receita líquida do mês ou diferença para o mês anterior
  const celula = (l, m, j, forte, escuro = false) => {
    const v = l.meses[m] || 0;
    const traco = <span className={escuro ? "text-neutro-500" : "text-neutro-300"}>–</span>;
    const peso = forte ? "font-semibold" : "";
    if (modo === "pct") {
      const base = rl?.meses[m] || 0;
      if (zero(base) || zero(v)) return traco;
      const c = escuro ? (v < 0 ? "text-red-300" : "text-white") : v < 0 ? "text-red-600" : "text-neutro-800";
      return <span className={`tnum ${c} ${peso}`}>{pctBR((v / base) * 100)}</span>;
    }
    if (modo === "delta") {
      if (j === 0) return traco;
      const d = v - (l.meses[data.meses[j - 1]] || 0);
      if (zero(d)) return traco;
      const c = escuro ? (d > 0 ? "text-green-300" : "text-red-300") : d > 0 ? "text-green-700" : "text-red-600";
      return <span className={`tnum ${c} ${peso}`}>{d > 0 ? "+" : "−"}{fmt(Math.abs(d))}</span>;
    }
    if (escuro) return <span className={`tnum ${v < 0 ? "text-red-300" : ""}`}>{fmt(v)}</span>;
    return <Valor v={v} forte={forte} />;
  };
  const corLinha = (l) => (l.id === "liquido" ? "#ffffff" : l.tipo === "total" ? COR.saldo : l.total >= 0 ? COR.entradas : COR.saidas);
  const verTendencia = data.meses.length >= 2;

  return (
    <div className="space-y-4">
      {cabecalho}

      <div className="grid gap-3 grid-cols-2 xl:grid-cols-4" data-testid="dre-kpis">
        {[
          ["receita_liquida", "Receita líquida", `Receita bruta ${brl(linha("receita").total)}`],
          ["lucro_bruto", "Lucro bruto", `Margem bruta ${pctTxt(linha("lucro_bruto").percentual) || "–"}`],
          ["operacional", "Resultado operacional", `${pctTxt(linha("operacional").percentual) || "–"} da receita líquida`],
          ["liquido", "Resultado líquido", `Margem líquida ${pctTxt(linha("liquido").percentual) || "–"}`],
        ].map(([id, label, detalhe], i) => (
          <Kpi key={id} i={i} label={label} valor={linha(id).total} detalhe={detalhe} anterior={temAnt ? linhaAnt(id)?.total ?? 0 : null} rotuloAnt={rotAnt} />
        ))}
      </div>

      <Card className="shadow-none rounded-2xl p-4 animate-in fade-in slide-in-from-bottom-2 duration-500 fill-mode-both" style={{ animationDelay: "200ms" }}>
        <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
          <div>
            <h3 className="text-sm font-semibold text-neutro-900">Da receita ao resultado</h3>
            <p className="text-xs text-neutro-500">Cada degrau mostra quanto ficou pelo caminho. Clique num degrau para abrir essa parte da tabela.</p>
          </div>
        </div>
        {semMovimento
          ? <EstadoVazio compacto titulo="Sem movimento no período" texto="Nenhuma receita ou despesa entre essas datas. Escolha outro período na régua." />
          : <Cascata key={`${p.inicio}|${p.fim}|${degraus.map((d) => d.valor.toFixed(2)).join(",")}`} degraus={degraus} onEscolher={abrirDegrau} />}
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <PillSelect tamanho="sm" rotulo="Mostrar os meses em" testid="dre-modo" valor={modo} onChange={setModo} className="w-64"
          opcoes={[{ valor: "rs", label: "R$" }, { valor: "pct", label: "% RL" }, { valor: "delta", label: "Δ mês" }]} />
        {comDetalhe.length > 0 && (
          <Button variant="ghost" size="sm" data-testid="dre-abrir-tudo"
            onClick={() => setAbertos(tudoAberto ? {} : Object.fromEntries(comDetalhe.map((l) => [l.id, true])))}>
            {tudoAberto ? <ChevronsDownUp className="h-4 w-4" /> : <ChevronsUpDown className="h-4 w-4" />}{tudoAberto ? "Recolher tudo" : "Abrir tudo"}
          </Button>
        )}
      </div>

      <Card className="shadow-none overflow-x-auto rounded-2xl">
        <table className="w-full text-sm" style={{ minWidth: 380 + (verTendencia ? 96 : 0) + data.meses.length * 110 }} data-testid="tabela-dre">
          <thead>
            <tr className="border-b bg-neutro-50 text-xs text-neutro-500">
              <th className="text-left font-medium px-4 py-2.5 sticky left-0 z-10 bg-neutro-50 min-w-[200px] sm:min-w-[340px]">Demonstração do resultado</th>
              {verTendencia && <th className="text-left font-medium px-3 py-2.5 w-[96px]">Tendência</th>}
              {data.meses.map((m) => <th key={m} className="text-right font-medium px-3 py-2.5 w-[110px] capitalize">{nomeMes(m)}</th>)}
              <th className="text-right font-medium px-3 py-2.5 w-[120px]">Total</th>
              <th className="text-right font-medium px-3 py-2.5 w-[64px]">% RL</th>
            </tr>
          </thead>
          <tbody>
            {data.linhas.map((l) => {
              const total = l.tipo === "total";
              const liq = l.id === "liquido";
              const aberto = !!abertos[l.id];
              const brilha = destaque.includes(l.id);
              const fundoNome = liq ? "bg-neutro-900" : brilha ? "bg-brand-50" : total ? "bg-neutro-50" : "bg-card";
              return [
                <tr key={l.id} id={`dre-linha-${l.id}`} data-testid={`dre-linha-${l.id}`}
                  className={`border-b transition-colors duration-700 ${liq ? "bg-neutro-900 text-white" : brilha ? "bg-brand-50" : total ? "bg-neutro-50 font-semibold" : "hover:bg-neutro-50/60"}`}>
                  <td className={`px-4 py-2 sticky left-0 z-10 transition-colors duration-700 ${fundoNome}`}>
                    {!total && l.detalhes.length > 0 ? (
                      <button className="inline-flex items-center gap-1 text-left font-medium text-neutro-800" aria-expanded={aberto}
                        onClick={() => setAbertos({ ...abertos, [l.id]: !aberto })} data-testid={`dre-abrir-${l.id}`}>
                        <ChevronRight className={`h-3.5 w-3.5 shrink-0 text-neutro-400 transition-transform duration-300 ${aberto ? "rotate-90" : ""}`} />{l.nome}
                      </button>
                    ) : <span className={total ? "" : "pl-5 font-medium text-neutro-800"}>{l.nome}</span>}
                  </td>
                  {verTendencia && <td className="px-3 py-1">{l.meses && serie(l).some((v) => !zero(v)) ? <Sparkline valores={serie(l)} cor={corLinha(l)} largura={76} altura={22} /> : null}</td>}
                  {data.meses.map((m, j) => <td key={m} className="px-3 py-2 text-right">{celula(l, m, j, total, liq)}</td>)}
                  <td className="px-3 py-2 text-right">{liq ? <span className={`tnum ${l.total < 0 ? "text-red-300" : ""}`}>{fmt(l.total)}</span> : <Valor v={l.total} forte />}</td>
                  <td className={`px-3 py-2 text-right text-xs tnum ${liq ? "" : "text-neutro-500"}`}>{pctTxt(l.percentual)}</td>
                </tr>,
                ...(!total ? l.detalhes.map((d) => (
                  <tr key={`${l.id}-${d.codigo}`} aria-hidden={!aberto} className={`text-xs text-neutro-600 hover:bg-neutro-50/60 ${aberto ? "border-b" : ""}`}>
                    <td className="p-0 sticky left-0 z-10 bg-card max-w-[200px] sm:max-w-[340px]">
                      <Abre aberto={aberto} className="pl-10 pr-4 py-1.5"><div className="truncate" title={`${d.codigo} ${d.nome}`}><span className="font-mono text-[11px] text-neutro-400 mr-2">{d.codigo}</span>{d.nome}</div></Abre>
                    </td>
                    {verTendencia && <td className="p-0"><Abre aberto={aberto} className="px-3 py-1">{serie(d).some((v) => !zero(v)) && <Sparkline valores={serie(d)} cor={d.total >= 0 ? COR.entradas : COR.saidas} largura={64} altura={16} />}</Abre></td>}
                    {data.meses.map((m, j) => <td key={m} className="p-0 text-right"><Abre aberto={aberto} className="px-3 py-1.5">{celula(d, m, j, false)}</Abre></td>)}
                    <td className="p-0 text-right"><Abre aberto={aberto} className="px-3 py-1.5"><Valor v={d.total} /></Abre></td>
                    <td className="p-0" />
                  </tr>
                )) : []),
              ];
            })}
          </tbody>
        </table>
      </Card>

      <Popover>
        <PopoverTrigger asChild>
          <Button variant="ghost" size="sm" className="text-neutro-500" data-testid="dre-como-calculamos"><Info className="h-4 w-4" />Como calculamos</Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[min(30rem,calc(100vw-2rem))] text-xs leading-relaxed text-neutro-600 space-y-2">
          <p className="text-sm font-semibold text-neutro-900">Como calculamos o DRE</p>
          <p>Regime de competência (CPC 00 e ITG 1000): receita pela emissão da NF-e (CPC 47), CMV pela baixa do estoque (CPC 16), DAS calculado sobre a receita do mês pelo Anexo II do Simples Nacional,
            tarifas dos marketplaces pela diferença entre o faturado e os repasses recebidos, depreciação linear (CPC 27). Demais despesas pela data do pagamento no extrato.</p>
          <p>No Simples Nacional o IRPJ, a CSLL, o PIS, a COFINS, o IPI, o ICMS e a CPP já estão dentro do DAS, por isso não há provisão de IR/CS.</p>
          <p className="text-neutro-500">A comparação dos cartões usa o período anterior de mesmo tamanho ({rotAnt}).</p>
        </PopoverContent>
      </Popover>
    </div>
  );
}
