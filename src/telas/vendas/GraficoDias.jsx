import { useMemo, useState } from "react";
import Link from "next/link";
import { COR, brlC, brlCurto, diaMes } from "@/components/graficos";

const num = (v) => new Intl.NumberFormat("pt-BR").format(Number(v) || 0);
const SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const SEMANA_LONGA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const diaSemana = (iso) => new Date(iso + "T12:00:00").getDay();

/** Junta os dias em semanas (para barras de períodos longos). Cada grupo guarda início e fim. */
export function porSemana(dias) {
  const out = [];
  for (let i = 0; i < dias.length; i += 7) {
    const g = dias.slice(i, i + 7);
    out.push({
      data: g[0].data, fim: g[g.length - 1].data,
      vendas: g.reduce((a, d) => a + d.vendas, 0), devolucoes: g.reduce((a, d) => a + d.devolucoes, 0), qtd: g.reduce((a, d) => a + d.qtd, 0),
    });
  }
  return out;
}

/** Escala "redonda" para as linhas de grade. */
function topo(max) {
  if (max <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(max)));
  const n = max / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

/**
 * Barras de vendas e devoluções por dia (ou por semana), clicáveis: cada coluna leva às notas daquele dia.
 * href(dia) devolve o link ou null (quem não abre a aba Notas vê só o gráfico).
 */
export function BarrasDias({ dias, href, altura = 220, testid }) {
  const [hover, setHover] = useState(null);
  const hi = topo(Math.max(0, ...dias.flatMap((d) => [d.vendas, d.devolucoes])));
  const passo = Math.max(1, Math.ceil(dias.length / 10));
  const ticks = [hi, hi / 2, 0];
  if (!dias.length) return <p className="text-sm text-neutro-500 py-6 text-center">Sem dias no período.</p>;
  return (
    <div className="relative" data-testid={testid}>
      <div className="flex gap-2">
        {/* eixo */}
        <div className="relative w-12 shrink-0 text-right text-[11px] text-neutro-500 tnum" style={{ height: altura }}>
          {ticks.map((t, i) => (
            <span key={i} className="absolute right-0 -translate-y-1/2" style={{ top: `${(i / (ticks.length - 1)) * 100}%` }}>{brlCurto(t)}</span>
          ))}
        </div>
        <div className="relative min-w-0 flex-1">
          <div className="relative" style={{ height: altura }}>
            {ticks.map((t, i) => (
              <div key={i} className={`absolute inset-x-0 border-t ${t === 0 ? "border-neutro-400" : "border-dashed border-neutro-200"}`} style={{ top: `${(i / (ticks.length - 1)) * 100}%` }} />
            ))}
            <div className="absolute inset-0 flex items-end">
              {dias.map((d, i) => {
                const link = href?.(d);
                const corpo = (
                  <>
                    <span className="absolute inset-0 rounded-md bg-neutro-100 opacity-0 transition-opacity group-hover:opacity-100" />
                    <span className="relative flex h-full w-full items-end justify-center gap-[2px] px-[12%]">
                      <span className="w-full max-w-[18px] rounded-t-[3px] transition-[height] duration-700 ease-out"
                        style={{ height: d.vendas ? `max(2px, ${(d.vendas / hi) * 100}%)` : 0, background: COR.entradas, transitionDelay: `${Math.min(i, 40) * 12}ms` }} />
                      {d.devolucoes > 0 && (
                        <span className="w-full max-w-[18px] rounded-t-[3px] transition-[height] duration-700 ease-out"
                          style={{ height: `max(2px, ${(d.devolucoes / hi) * 100}%)`, background: COR.saidas }} />
                      )}
                    </span>
                  </>
                );
                const props = {
                  className: "group relative flex h-full min-w-0 flex-1 items-end focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 rounded-md",
                  onMouseEnter: () => setHover(i), onMouseLeave: () => setHover(null), onFocus: () => setHover(i), onBlur: () => setHover(null),
                  "aria-label": `${d.fim ? `${diaMes(d.data)} a ${diaMes(d.fim)}` : diaMes(d.data)}: vendas ${brlC(d.vendas)}, devoluções ${brlC(d.devolucoes)}`,
                  "data-testid": `dia-${d.data}`,
                };
                return link ? <Link key={d.data} {...props} href={link}>{corpo}</Link> : <div key={d.data} {...props}>{corpo}</div>;
              })}
            </div>
          </div>
          {/* rótulos */}
          <div className="mt-1.5 flex text-[11px] text-neutro-500">
            {dias.map((d, i) => <span key={d.data} className="min-w-0 flex-1 text-center whitespace-nowrap overflow-visible">{i % passo === 0 ? diaMes(d.data) : ""}</span>)}
          </div>
          {hover !== null && dias[hover] && (
            <div className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-lg border bg-white px-3 py-2 text-xs shadow-lg animate-in fade-in zoom-in-95 duration-150"
              style={{ left: `${Math.min(88, Math.max(12, ((hover + 0.5) / dias.length) * 100))}%`, top: 4 }}>
              <div className="font-semibold text-neutro-900 mb-1">
                {dias[hover].fim ? `${diaMes(dias[hover].data)} a ${diaMes(dias[hover].fim)}` : `${SEMANA[diaSemana(dias[hover].data)]}, ${diaMes(dias[hover].data)}`}
              </div>
              <div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ background: COR.entradas }} />Vendas: <b className="tnum">{brlC(dias[hover].vendas)}</b> <span className="text-neutro-500">({num(dias[hover].qtd)})</span></div>
              <div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ background: COR.saidas }} />Devoluções: <b className="tnum">{brlC(dias[hover].devolucoes)}</b></div>
              {href && <div className="mt-1 text-brand-700">Clique para ver as notas</div>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// tons do calendário, do vazio ao maior dia (classes por extenso)
const TONS = ["bg-neutro-100", "bg-green-100", "bg-green-300", "bg-green-500", "bg-green-700"];

/**
 * Calendário de calor: um quadrado por dia (colunas = semanas, linhas = dias da semana).
 * Mostra o padrão da semana em períodos longos. Clicar num dia abre as notas dele.
 */
export function CalendarioCalor({ dias, href, testid }) {
  const { semanas, max, media, meses } = useMemo(() => {
    const max = Math.max(0, ...dias.map((d) => d.vendas));
    // completa a primeira semana a partir do domingo
    const lista = [...Array(dias.length ? diaSemana(dias[0].data) : 0).fill(null), ...dias];
    const semanas = [];
    for (let i = 0; i < lista.length; i += 7) semanas.push(lista.slice(i, i + 7));
    const meses = semanas.map((s, i) => {
      const prim = s.find((d) => d && (d.data.slice(8) === "01" || (i === 0 && d)));
      return prim && (i === 0 || prim.data.slice(8) <= "07") ? MESES[Number(prim.data.slice(5, 7)) - 1] : "";
    });
    // média de vendas por dia da semana
    const soma = Array(7).fill(0), cont = Array(7).fill(0);
    for (const d of dias) { const w = diaSemana(d.data); soma[w] += d.vendas; cont[w]++; }
    const media = soma.map((s, w) => (cont[w] ? s / cont[w] : 0));
    return { semanas, max, media, meses };
  }, [dias]);
  const tom = (v) => (!v || !max ? 0 : Math.min(4, 1 + Math.floor((v / max) * 3.999)));
  const melhor = media.indexOf(Math.max(...media));
  const pior = media.indexOf(Math.min(...media.map((m, w) => (m || Infinity))));
  return (
    <div data-testid={testid}>
      <div className="overflow-x-auto pb-1">
        <div className="inline-flex gap-2">
          <div className="grid grid-rows-[14px_repeat(7,minmax(0,1fr))] gap-[3px] text-[10px] text-neutro-500">
            <span />
            {SEMANA.map((s, w) => <span key={s} className="h-3.5 leading-[14px] sm:h-4 sm:leading-4">{w % 2 ? s : ""}</span>)}
          </div>
          {semanas.map((s, i) => (
            <div key={i} className="grid grid-rows-[14px_repeat(7,minmax(0,1fr))] gap-[3px]">
              <span className="text-[10px] text-neutro-500 whitespace-nowrap">{meses[i]}</span>
              {Array.from({ length: 7 }, (_, w) => {
                const d = s[w];
                if (!d) return <span key={w} className="h-3.5 w-3.5 sm:h-4 sm:w-4" />;
                const cls = `block h-3.5 w-3.5 sm:h-4 sm:w-4 rounded-[3px] ${TONS[tom(d.vendas)]} transition-transform duration-150 hover:scale-125 hover:ring-1 hover:ring-neutro-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 animate-in fade-in zoom-in-50 fill-mode-both`;
                const titulo = `${SEMANA[w]}, ${diaMes(d.data)}: ${brlC(d.vendas)} em ${num(d.qtd)} nota(s)${d.devolucoes ? ` · devoluções ${brlC(d.devolucoes)}` : ""}`;
                const link = href?.(d);
                const st = { animationDelay: `${Math.min(i, 60) * 8}ms` };
                return link
                  ? <Link key={w} href={link} className={cls} style={st} title={titulo} aria-label={titulo} data-testid={`calor-${d.data}`} />
                  : <span key={w} className={cls} style={st} title={titulo} data-testid={`calor-${d.data}`} />;
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-neutro-500">
        {max > 0 ? (
          <span data-testid="calor-padrao">
            Dia mais forte: <b className="text-neutro-800">{SEMANA_LONGA[melhor]}</b> (média {brlCurto(media[melhor])})
            {pior >= 0 && pior !== melhor && <> · mais fraco: <b className="text-neutro-800">{SEMANA_LONGA[pior]}</b> ({brlCurto(media[pior])})</>}
          </span>
        ) : <span>Sem vendas no período.</span>}
        <span className="inline-flex items-center gap-1">Menos{TONS.map((t) => <span key={t} className={`h-3 w-3 rounded-[3px] ${t}`} />)}Mais</span>
      </div>
    </div>
  );
}
