import { useEffect, useState } from "react";
import { COR, brlC, brlCurto } from "@/components/graficos";
import { useMenosMovimento } from "@/lib/movimento";
import { pctBR, useLargura } from "./comum";

const soma = (linha, ids) => ids.reduce((a, id) => a + (linha(id)?.total || 0), 0);

/** Degraus da cascata a partir das linhas do DRE (cada degrau sabe quais linhas da tabela ele abre). */
export function degrausDre(linha) {
  const d = [
    { id: "receita", nome: "Receita bruta", curto: "Receita", valor: soma(linha, ["receita"]), linhas: ["receita"], inicio: true },
    { id: "deducao", nome: "Deduções (DAS, devoluções)", curto: "Deduções", valor: soma(linha, ["deducao"]), linhas: ["deducao"] },
    { id: "custo", nome: "Custo dos produtos vendidos", curto: "CMV", valor: soma(linha, ["custo"]), linhas: ["custo"] },
    { id: "despesas", nome: "Despesas operacionais", curto: "Despesas", valor: soma(linha, ["vendas", "administrativas", "tributarias", "depreciacao"]), linhas: ["vendas", "administrativas", "tributarias", "depreciacao"] },
    { id: "financeiro", nome: "Financeiro e outras", curto: "Financ.", valor: soma(linha, ["rec_financeira", "desp_financeira", "outras"]), linhas: ["rec_financeira", "desp_financeira", "outras"] },
    { id: "liquido", nome: "Resultado líquido", curto: "Líquido", valor: linha("liquido")?.total || 0, linhas: ["liquido"], fim: true },
  ];
  return d.filter((x) => x.id !== "financeiro" || Math.abs(x.valor) >= 0.005);
}

/**
 * Gráfico em cascata (waterfall) em SVG: a receita bruta desce degrau a degrau até o resultado líquido.
 * As barras crescem em sequência; clicar num degrau chama onEscolher(degrau).
 */
export function Cascata({ degraus, onEscolher, altura = 260 }) {
  const [ref, w] = useLargura(260);
  const menos = useMenosMovimento();
  const [pronto, setPronto] = useState(false);
  const [hover, setHover] = useState(null);
  useEffect(() => { const t = setTimeout(() => setPronto(true), 40); return () => clearTimeout(t); }, []);
  const anima = pronto || menos;

  // de onde cada barra sai e onde chega
  let acc = 0;
  const barras = degraus.map((d) => {
    let de, ate;
    if (d.inicio) { de = 0; ate = d.valor; acc = d.valor; }
    else if (d.fim) { de = 0; ate = d.valor; }
    else { de = acc; ate = acc + d.valor; acc = ate; }
    return { ...d, de, ate };
  });
  const vals = barras.flatMap((b) => [b.de, b.ate]);
  const lo = Math.min(0, ...vals), hi = Math.max(0, ...vals);
  const estreito = w < 520;
  const m = { t: 22, r: 8, b: 40, l: estreito ? 8 : 16 };
  const iw = w - m.l - m.r, ih = altura - m.t - m.b;
  const y = (v) => m.t + ih - ((v - lo) / (hi - lo || 1)) * ih;
  const banda = iw / barras.length;
  const bw = Math.min(64, banda * 0.58);
  const x = (i) => m.l + i * banda + (banda - bw) / 2;
  const receita = degraus.find((d) => d.inicio)?.valor || 0;
  const cor = (b) => (b.inicio || b.fim ? (b.ate < 0 ? COR.negativo : COR.saldo) : b.valor >= 0 ? COR.entradas : COR.saidas);
  const fonte = estreito ? 9.5 : 11;

  return (
    <div ref={ref} className="relative w-full" data-testid="dre-cascata">
      <svg width={w} height={altura} role="img" aria-label="Cascata do resultado: da receita bruta ao resultado líquido" onMouseLeave={() => setHover(null)}>
        <line x1={m.l} x2={w - m.r} y1={y(0)} y2={y(0)} stroke="#94979F" />
        {barras.map((b, i) => {
          const topo = y(Math.max(b.de, b.ate)), base = y(Math.min(b.de, b.ate));
          const h = Math.max(1.5, base - topo);
          const sobe = b.ate >= b.de;
          const atraso = i * 140;
          const prox = barras[i + 1];
          const rotuloEmCima = b.ate >= b.de;
          return (
            <g key={b.id} role="button" tabIndex={0} aria-label={`${b.nome}: ${brlC(b.valor)}. Abrir na tabela`}
              data-testid={`cascata-degrau-${b.id}`} className="cursor-pointer outline-none"
              onClick={() => onEscolher?.(b)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onEscolher?.(b); } }}
              onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}
              style={{ opacity: hover == null || hover === i ? 1 : 0.45, transition: "opacity 200ms" }}>
              <rect x={m.l + i * banda} y={m.t} width={banda} height={ih} fill="transparent" />
              <rect x={x(i)} y={topo} width={bw} height={h} rx="4" fill={cor(b)}
                style={{
                  transformBox: "fill-box", transformOrigin: sobe ? "bottom" : "top",
                  transform: anima ? "scaleY(1)" : "scaleY(0)",
                  transition: menos ? "none" : `transform 520ms cubic-bezier(.2,1.1,.4,1) ${atraso}ms`,
                }} />
              {prox && (
                <line x1={x(i) + bw} x2={x(i + 1)} y1={y(b.ate)} y2={y(b.ate)} stroke="#94979F" strokeDasharray="3 3"
                  style={{ opacity: anima ? 1 : 0, transition: menos ? "none" : `opacity 300ms ${atraso + 420}ms` }} />
              )}
              <text x={x(i) + bw / 2} y={rotuloEmCima ? topo - 6 : base + 13} textAnchor="middle" fontSize={fonte} fontWeight="600"
                fill={b.ate < 0 && (b.inicio || b.fim) ? COR.negativo : COR.texto}
                style={{ opacity: anima ? 1 : 0, transition: menos ? "none" : `opacity 300ms ${atraso + 300}ms` }}>
                {brlCurto(b.valor)}
              </text>
              <text x={x(i) + bw / 2} y={altura - 9} textAnchor="middle" fontSize={fonte} fill={hover === i ? COR.texto : COR.eixo}>{b.curto}</text>
            </g>
          );
        })}
      </svg>
      {hover != null && barras[hover] && (
        <div className="pointer-events-none absolute z-10 rounded-md border bg-popover px-3 py-2 text-xs shadow-sm whitespace-nowrap animate-in fade-in duration-150"
          style={{ left: Math.min(Math.max(4, x(hover) + bw / 2 - 90), w - 184), top: 0 }}>
          <div className="font-semibold text-neutro-900">{barras[hover].nome}</div>
          <div className="tnum" style={{ color: barras[hover].valor < 0 ? COR.negativo : COR.texto }}>{brlC(barras[hover].valor)}</div>
          {receita > 0 && !barras[hover].inicio && <div className="text-neutro-500">{pctBR((barras[hover].valor / receita) * 100)} da receita bruta</div>}
          <div className="mt-0.5 text-[10.5px] text-brand-700">clique para abrir na tabela</div>
        </div>
      )}
    </div>
  );
}
