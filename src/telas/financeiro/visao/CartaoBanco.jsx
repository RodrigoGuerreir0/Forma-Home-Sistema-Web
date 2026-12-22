import Link from "next/link";
import { ArrowUpRight, Wifi } from "lucide-react";
import { Contador } from "@/components/Contador";
import { Sparkline } from "@/components/graficos";
import { brl } from "@/lib/format";
import { entrada } from "@/lib/movimento";

// cores de cada banco (fundo em degradê e cor do texto)
const CORES = [
  [/ita[uú]/i, "linear-gradient(135deg,#EC7000,#F59B3D)", "#fff"],
  [/bradesco/i, "linear-gradient(135deg,#CC092F,#E8355A)", "#fff"],
  [/banco do brasil|^bb$/i, "linear-gradient(135deg,#FCE300,#F5C800)", "#003DA5"],
  [/nubank|^nu$/i, "linear-gradient(135deg,#820AD1,#A43BEB)", "#fff"],
  [/santander/i, "linear-gradient(135deg,#EC0000,#FF4B4B)", "#fff"],
  [/caixa/i, "linear-gradient(135deg,#005CA9,#1C7DD1)", "#fff"],
  [/inter/i, "linear-gradient(135deg,#FF7A00,#FF9E45)", "#fff"],
  [/c6/i, "linear-gradient(135deg,#1F1F1F,#3A3A3A)", "#fff"],
  [/sicoob|sicredi/i, "linear-gradient(135deg,#00A091,#2BC4B4)", "#fff"],
  [/mercado pago/i, "linear-gradient(135deg,#00A1E4,#3CC0F5)", "#fff"],
];
const PADRAO = ["linear-gradient(135deg,#1F2840,#2F3D63)", "#fff"];

export function corBanco(banco) {
  const c = CORES.find(([re]) => re.test(banco || ""));
  return c ? [c[1], c[2]] : PADRAO;
}

/**
 * Conta bancária como cartão do banco: cor do banco, saldo e a linha do saldo nos últimos 30 dias. Clicar filtra a Visão geral.
 * Todos os cartões têm o mesmo tamanho: nomes longos são cortados (o nome inteiro aparece ao passar o mouse) e o espaço da
 * linha de variação/sparkline fica reservado mesmo quando não há dados.
 * `saldo`: saldo a mostrar (o atual ou o do fim do período; null = carregando). `rotulo`: "Saldo agora" ou "Saldo em dd/mm/aaaa".
 * `historico`: true quando o saldo é de uma data passada (aí a variação de 30 dias, que é até hoje, não aparece).
 */
export function CartaoBanco({ c, i, ativo, onClick, saldo = c.saldo, rotulo = "Saldo agora", historico = false }) {
  const [fundo, texto] = corBanco(c.banco);
  const serie = historico ? [] : (c.serie_30d || []).map((p) => p.saldo);
  const variacao = serie.length > 1 ? serie[serie.length - 1] - serie[0] : 0;
  const e = entrada(i, { passo: 60, de: "bottom-4" });
  const tipo = c.tipo === "aplicacao" ? "Aplicações" : "Conta corrente";
  return (
    <div className={`flex h-full min-w-0 flex-col ${e.className}`} style={e.style}>
      <button type="button" onClick={onClick} data-testid={`saldo-conta-${c.id}`} aria-pressed={ativo}
        title={`${c.nome} · ${c.banco || ""}\n${ativo ? "Clique para voltar a ver todas as contas" : "Clique para ver a Visão geral só desta conta"}`}
        className={`group relative flex min-h-[148px] w-full flex-1 flex-col overflow-hidden rounded-2xl p-4 text-left shadow-md transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl active:scale-[.98]
          ${ativo ? "ring-4 ring-brand-300 ring-offset-2" : ""}`}
        style={{ background: fundo, color: texto }}>
        {/* brilho e chip decorativos */}
        <span aria-hidden className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-white/10" />
        <span aria-hidden className="absolute -right-4 top-10 h-20 w-20 rounded-full bg-white/10" />
        <div className="relative flex w-full items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="truncate text-[11px] font-semibold uppercase tracking-wider opacity-80">{c.banco || "\u00a0"}</div>
            <div className="truncate text-sm font-bold">{c.nome}</div>
          </div>
          <span aria-hidden className="flex shrink-0 items-center gap-1 opacity-80">
            <span className="h-5 w-7 rounded-[5px] bg-gradient-to-br from-amber-200 to-amber-400 ring-1 ring-black/10" />
            <Wifi className="h-4 w-4 rotate-90" />
          </span>
        </div>
        <div className="relative mt-auto flex w-full items-end justify-between gap-2 pt-3">
          <div className="min-w-0 flex-1">
            <div className="truncate text-[10px] uppercase tracking-wider opacity-70" data-testid={`saldo-conta-rotulo-${c.id}`}>{tipo} · {rotulo}</div>
            <div className="truncate text-xl font-bold leading-tight" data-testid={`saldo-conta-valor-${c.id}`}>
              {saldo == null ? <span className="my-1 block h-5 w-28 animate-pulse rounded bg-white/30" aria-label="Carregando" /> : <Contador valor={saldo} formato={brl} />}
            </div>
            <div className="h-4 truncate text-[11px] tnum opacity-80">
              {serie.length > 1 ? `${variacao >= 0 ? "▲" : "▼"} ${brl(Math.abs(variacao))} em 30 dias` : historico ? "Saldo no fim do dia" : "\u00a0"}
            </div>
          </div>
          <span className="flex h-[34px] w-24 shrink-0 items-end opacity-90" title={serie.length > 1 ? "Saldo nos últimos 30 dias" : undefined}
            data-testid={serie.length > 1 ? `saldo-conta-sparkline-${c.id}` : undefined}>
            {serie.length > 1 && <Sparkline valores={serie} cor={texto === "#fff" ? "rgba(255,255,255,.95)" : texto} largura={96} altura={34} />}
          </span>
        </div>
      </button>
      <Link href={`/financeiro/lancamentos?conta_id=${c.id}`} data-testid={`saldo-conta-lancamentos-${c.id}`}
        className="mt-1.5 inline-flex items-center gap-0.5 self-start px-1 text-xs text-neutro-500 hover:text-brand-700">
        Ver lançamentos<ArrowUpRight className="h-3 w-3" />
      </Link>
    </div>
  );
}
