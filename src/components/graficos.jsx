"use client";
import { useEffect, useMemo, useRef, useState } from "react";

// Cores (paleta validada para daltonismo): papel de cada cor é fixo em todo o Dashboard
export const COR = {
  saldo: "#2B4ACB", // cobalto
  entradas: "#1F9D74", // verde
  saidas: "#E07B3F", // laranja argila
  negativo: "#C42B3A", // vermelho (só para valor negativo)
  grade: "#E7E4DD",
  eixo: "#5F6470",
  texto: "#16181D",
};

const brlFmt = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const brlC = (v) => brlFmt.format(Number(v) || 0);
export function brlCurto(v) {
  const n = Number(v) || 0;
  const a = Math.abs(n);
  const s = n < 0 ? "-" : "";
  if (a >= 1e6) return `${s}R$ ${(a / 1e6).toFixed(1).replace(".0", "").replace(".", ",")} mi`;
  if (a >= 1e3) return `${s}R$ ${(a / 1e3).toFixed(a >= 1e4 ? 0 : 1).replace(".0", "").replace(".", ",")} mil`;
  return `${s}R$ ${a.toFixed(0)}`;
}
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const nomeMes = (comp) => `${MESES[Number(comp.slice(5, 7)) - 1]}/${comp.slice(2, 4)}`;
export const diaMes = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

function useLargura() {
  const ref = useRef(null);
  const [w, setW] = useState(600);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(200, Math.floor(e.contentRect.width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

function escalaY(min, max, n = 4) {
  if (min === max) { min -= 1; max += 1; }
  const passoBruto = (max - min) / n;
  const mag = 10 ** Math.floor(Math.log10(passoBruto));
  const passo = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((p) => p >= passoBruto) || passoBruto;
  const lo = Math.floor(min / passo) * passo;
  const hi = Math.ceil(max / passo) * passo;
  const ticks = [];
  for (let v = lo; v <= hi + passo / 2; v += passo) ticks.push(Math.round(v * 100) / 100);
  return { lo, hi, ticks };
}

function Tooltip({ x, y, largura, children }) {
  const esquerda = x > largura - 170;
  return (
    <div className="pointer-events-none absolute z-10 rounded-md border bg-white px-3 py-2 text-xs shadow-md whitespace-nowrap"
      style={{ left: esquerda ? undefined : x + 12, right: esquerda ? largura - x + 12 : undefined, top: Math.max(0, y - 10) }}>
      {children}
    </div>
  );
}

/** Área com linha (série diária), com linha do zero e cursor com valor. */
export function GraficoArea({ pontos, cor = COR.saldo, altura = 220, rotulo = "Saldo", testid }) {
  const [ref, w] = useLargura();
  const [hover, setHover] = useState(null);
  const m = { t: 12, r: 12, b: 26, l: 64 };
  const iw = w - m.l - m.r;
  const ih = altura - m.t - m.b;
  const vals = pontos.map((p) => p.saldo);
  const { lo, hi, ticks } = useMemo(() => escalaY(Math.min(0, ...vals), Math.max(0, ...vals)), [vals.join(",")]);
  const x = (i) => m.l + (pontos.length <= 1 ? iw / 2 : (i / (pontos.length - 1)) * iw);
  const y = (v) => m.t + ih - ((v - lo) / (hi - lo || 1)) * ih;
  const linha = pontos.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.saldo).toFixed(1)}`).join("");
  const area = `${linha}L${x(pontos.length - 1).toFixed(1)},${y(0).toFixed(1)}L${x(0).toFixed(1)},${y(0).toFixed(1)}Z`;
  const passoX = Math.max(1, Math.ceil(pontos.length / Math.max(2, Math.floor(iw / 70))));
  const mover = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - r.left - m.l) / iw) * (pontos.length - 1));
    setHover(Math.min(pontos.length - 1, Math.max(0, i)));
  };
  const idGrad = `grad-${testid || rotulo}`.replace(/\W/g, "");
  return (
    <div ref={ref} className="relative w-full" data-testid={testid}>
      <svg width={w} height={altura} onMouseMove={mover} onMouseLeave={() => setHover(null)} role="img" aria-label={rotulo}>
        <defs>
          <linearGradient id={idGrad} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={cor} stopOpacity="0.22" />
            <stop offset="100%" stopColor={cor} stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={m.l} x2={w - m.r} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#94979F" : COR.grade} strokeDasharray={t === 0 ? "" : "3 3"} />
            <text x={m.l - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize="11" fill={COR.eixo}>{brlCurto(t)}</text>
          </g>
        ))}
        {pontos.map((p, i) => (i % passoX === 0 || i === pontos.length - 1) && (i === pontos.length - 1 || pontos.length - 1 - i >= passoX * 0.6) ? (
          <text key={p.data} x={x(i)} y={altura - 8} textAnchor={i === 0 ? "start" : i === pontos.length - 1 ? "end" : "middle"} fontSize="11" fill={COR.eixo}>{diaMes(p.data)}</text>
        ) : null)}
        <path d={area} fill={`url(#${idGrad})`} />
        <path d={linha} fill="none" stroke={cor} strokeWidth="2" strokeLinejoin="round" />
        {hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={m.t} y2={m.t + ih} stroke="#94979F" />
            <circle cx={x(hover)} cy={y(pontos[hover].saldo)} r="4.5" fill={cor} stroke="#fff" strokeWidth="2" />
          </g>
        )}
      </svg>
      {hover !== null && (
        <Tooltip x={x(hover)} y={y(pontos[hover].saldo)} largura={w}>
          <div className="text-neutro-500">{diaMes(pontos[hover].data)}/{pontos[hover].data.slice(0, 4)}</div>
          <div className="font-semibold tnum" style={{ color: pontos[hover].saldo < 0 ? COR.negativo : COR.texto }}>{rotulo}: {brlC(pontos[hover].saldo)}</div>
        </Tooltip>
      )}
    </div>
  );
}

/** Barras agrupadas por mês: entradas x saídas, com o resultado escrito embaixo. */
export function GraficoFluxo({ meses, altura = 240, testid, rotulos = ["Entradas", "Saídas", "Resultado"] }) {
  const [ref, w] = useLargura();
  const [hover, setHover] = useState(null);
  const m = { t: 12, r: 8, b: 44, l: 64 };
  const iw = w - m.l - m.r;
  const ih = altura - m.t - m.b;
  const max = Math.max(1, ...meses.flatMap((x) => [x.entradas, x.saidas]));
  const { hi, ticks } = escalaY(0, max);
  const y = (v) => m.t + ih - (v / hi) * ih;
  const grupo = iw / meses.length;
  const barra = Math.min(28, (grupo - 16) / 2);
  // em telas estreitas o rótulo de resultado vira "7,3k" para não encostar no vizinho
  const estreito = grupo < 64;
  const passo = grupo < 34 ? 2 : 1; // abaixo disso, um mês sim outro não (o detalhe fica no tooltip)
  const mostra = (i) => (meses.length - 1 - i) % passo === 0;
  const rotRes = (v) => (estreito ? brlCurto(v).replace("R$ ", "").replace(" mil", "k").replace(" mi", "M") : brlCurto(v));
  return (
    <div ref={ref} className="relative w-full" data-testid={testid}>
      <svg width={w} height={altura} role="img" aria-label="Fluxo de caixa por mês">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={m.l} x2={w - m.r} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#94979F" : COR.grade} strokeDasharray={t === 0 ? "" : "3 3"} />
            <text x={m.l - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize="11" fill={COR.eixo}>{brlCurto(t)}</text>
          </g>
        ))}
        {meses.map((x, i) => {
          const cx = m.l + grupo * i + grupo / 2;
          const bar = (v, dx, cor) => {
            const h = Math.max(v > 0 ? 2 : 0, y(0) - y(v));
            return <path d={`M${cx + dx},${y(0)}v${-Math.max(0, h - 4)}q0,-4 4,-4h${barra - 8}q4,0 4,4v${Math.max(0, h - 4)}z`} fill={cor} />;
          };
          return (
            <g key={x.mes} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={m.l + grupo * i} y={m.t} width={grupo} height={ih} fill={hover === i ? "#EDEBE5" : "transparent"} />
              {x.entradas > 0 && bar(x.entradas, -barra - 1, COR.entradas)}
              {x.saidas > 0 && bar(x.saidas, 1, COR.saidas)}
              {mostra(i) && <text x={cx} y={altura - 26} textAnchor="middle" fontSize="11" fill={COR.eixo}>{nomeMes(x.mes)}</text>}
              {mostra(i) && <text x={cx} y={altura - 10} textAnchor="middle" fontSize={estreito ? 10 : 11} fontWeight="600" fill={x.resultado < 0 ? COR.negativo : COR.texto}>
                {x.entradas || x.saidas ? rotRes(x.resultado) : "—"}
              </text>}
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <Tooltip x={m.l + grupo * hover + grupo / 2} y={y(Math.max(meses[hover].entradas, meses[hover].saidas))} largura={w}>
          <div className="font-medium mb-1">{nomeMes(meses[hover].mes)}</div>
          <div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ background: COR.entradas }} />{rotulos[0]}: <b className="tnum">{brlC(meses[hover].entradas)}</b></div>
          <div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ background: COR.saidas }} />{rotulos[1]}: <b className="tnum">{brlC(meses[hover].saidas)}</b></div>
          <div className="mt-1 border-t pt-1">{rotulos[2]}: <b className="tnum" style={{ color: meses[hover].resultado < 0 ? COR.negativo : COR.texto }}>{brlC(meses[hover].resultado)}</b></div>
        </Tooltip>
      )}
    </div>
  );
}

/** Barras horizontais com nome e valor (positivo azul, negativo vermelho). */
export function BarrasHorizontais({ itens, cor = COR.saldo, testid, vazio = "Sem dados.", fmt = brlC }) {
  const max = Math.max(1, ...itens.map((i) => Math.abs(i.valor)));
  const temNeg = itens.some((i) => i.valor < 0);
  if (!itens.length) return <p className="text-sm text-neutro-500 py-6 text-center">{vazio}</p>;
  return (
    <div className="space-y-2.5" data-testid={testid}>
      {itens.map((i) => {
        const pct = (Math.abs(i.valor) / max) * (temNeg ? 50 : 100);
        const neg = i.valor < 0;
        return (
          <div key={i.nome} title={`${i.nome}: ${fmt(i.valor)}`}>
            <div className="flex justify-between gap-2 text-xs">
              <span className="truncate text-neutro-700">{i.nome}</span>
              <span className="tnum font-medium shrink-0" style={{ color: neg ? COR.negativo : COR.texto }}>{fmt(i.valor)}</span>
            </div>
            <div className="relative mt-1 h-2 rounded bg-neutro-100">
              {temNeg && <div className="absolute left-1/2 top-[-2px] bottom-[-2px] w-px bg-neutro-300" />}
              <div className="absolute top-0 h-2 rounded" style={{
                width: `${Math.max(pct, 0.8)}%`, background: neg ? COR.negativo : cor,
                left: temNeg ? (neg ? `${50 - pct}%` : "50%") : 0,
              }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Mini linha para os cartões de resumo. */
export function Sparkline({ valores, cor = COR.saldo, largura = 120, altura = 32 }) {
  if (!valores?.length) return null;
  const min = Math.min(...valores);
  const max = Math.max(...valores);
  const pts = valores.map((v, i) => `${((i / Math.max(1, valores.length - 1)) * largura).toFixed(1)},${(altura - 2 - ((v - min) / (max - min || 1)) * (altura - 4)).toFixed(1)}`).join(" ");
  return (
    <svg width={largura} height={altura} aria-hidden="true">
      <polyline points={pts} fill="none" stroke={cor} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function Legenda({ itens }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutro-600">
      {itens.map(([nome, cor]) => <span key={nome} className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: cor }} />{nome}</span>)}
    </div>
  );
}

/** Barras por dia (quantidades), com tooltip. series: [{chave, nome, cor}] empilhadas lado a lado. */
export function BarrasDiarias({ dias, series, altura = 220, testid, unidade = "vasos", fmt = null, fmtEixo = null, rotuloX = diaMes }) {
  const [ref, w] = useLargura();
  const [hover, setHover] = useState(null);
  const m = { t: 12, r: 8, b: 26, l: fmtEixo ? 64 : 40 };
  const iw = w - m.l - m.r;
  const ih = altura - m.t - m.b;
  const max = Math.max(1, ...dias.flatMap((d) => series.map((s) => d[s.chave] || 0)));
  const { hi, ticks } = escalaY(0, max);
  const y = (v) => m.t + ih - (v / hi) * ih;
  const grupo = iw / dias.length;
  const barra = Math.max(3, Math.min(22, (grupo - 6) / series.length - 2));
  const passoX = Math.max(1, Math.ceil(dias.length / Math.max(2, Math.floor(iw / 56))));
  return (
    <div ref={ref} className="relative w-full" data-testid={testid}>
      <svg width={w} height={altura} role="img" aria-label="Produção por dia">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={m.l} x2={w - m.r} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#94979F" : COR.grade} strokeDasharray={t === 0 ? "" : "3 3"} />
            <text x={m.l - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize="11" fill={COR.eixo}>{fmtEixo ? fmtEixo(t) : Math.round(t)}</text>
          </g>
        ))}
        {dias.map((d, i) => {
          const x0 = m.l + grupo * i + (grupo - series.length * (barra + 2)) / 2;
          return (
            <g key={d.data} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={m.l + grupo * i} y={m.t} width={grupo} height={ih} fill={hover === i ? "#EDEBE5" : "transparent"} />
              {series.map((s, j) => {
                const v = d[s.chave] || 0;
                if (!v) return null;
                const h = Math.max(2, y(0) - y(v));
                const r = Math.min(3, barra / 2, h);
                const x = x0 + j * (barra + 2);
                return <path key={s.chave} d={`M${x},${y(0)}v${-(h - r)}q0,${-r} ${r},${-r}h${barra - 2 * r}q${r},0 ${r},${r}v${h - r}z`} fill={s.cor} />;
              })}
              {(i % passoX === 0 || (i === dias.length - 1 && (i % passoX) * grupo >= 44)) && (
                <text x={m.l + grupo * i + grupo / 2} y={altura - 8} textAnchor="middle" fontSize="11" fill={COR.eixo}>{rotuloX(d.data)}</text>
              )}
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <Tooltip x={m.l + grupo * hover + grupo / 2} y={y(Math.max(...series.map((s) => dias[hover][s.chave] || 0)))} largura={w}>
          <div className="font-medium mb-1">{rotuloX(dias[hover].data)}</div>
          {series.map((s) => (
            <div key={s.chave} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ background: s.cor }} />{s.nome}: <b className="tnum">{fmt ? fmt(dias[hover][s.chave] || 0) : dias[hover][s.chave] || 0}</b> {fmt ? "" : unidade}</div>
          ))}
        </Tooltip>
      )}
    </div>
  );
}

/**
 * Barras verticais por mês (uma série). Meses futuros ficam mais claros; o mês selecionado fica destacado.
 * meses: [{ mes: "2026-08", valor, futuro, detalhe: [[rotulo, valor]] }]
 */
export function BarrasMensais({ meses, cor = COR.saidas, altura = 230, selecionado = null, onSelecionar, testid, rotuloSerie = "Total" }) {
  const [ref, w] = useLargura();
  const [hover, setHover] = useState(null);
  const m = { t: 22, r: 8, b: 28, l: 60 };
  const iw = w - m.l - m.r;
  const ih = altura - m.t - m.b;
  const max = Math.max(1, ...meses.map((x) => x.valor));
  const { hi, ticks } = escalaY(0, max);
  const y = (v) => m.t + ih - (Math.max(0, v) / hi) * ih;
  const grupo = iw / Math.max(1, meses.length);
  const barra = Math.max(6, Math.min(40, grupo * 0.62));
  const mostrarValor = grupo >= 46;
  return (
    <div ref={ref} className="relative w-full select-none" data-testid={testid}>
      <svg width={w} height={altura} role="img" aria-label="Total por mês">
        <defs>
          <pattern id="hachura-futuro" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill={cor} opacity="0.22" />
            <line x1="0" y1="0" x2="0" y2="6" stroke={cor} strokeWidth="2" opacity="0.55" />
          </pattern>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={m.l} x2={w - m.r} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#94979F" : COR.grade} strokeDasharray={t === 0 ? "" : "3 3"} />
            <text x={m.l - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize="11" fill={COR.eixo}>{brlCurto(t)}</text>
          </g>
        ))}
        {meses.map((x, i) => {
          const cx = m.l + grupo * i + grupo / 2;
          const h = x.valor > 0 ? Math.max(2, y(0) - y(x.valor)) : 0;
          const r = Math.min(4, barra / 2, h);
          const sel = selecionado === x.mes;
          const apagado = selecionado && !sel;
          const x0 = cx - barra / 2;
          return (
            <g key={x.mes} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onClick={() => onSelecionar?.(sel ? null : x.mes)} style={{ cursor: onSelecionar ? "pointer" : "default" }}>
              <rect x={m.l + grupo * i} y={m.t - 18} width={grupo} height={ih + 18} fill={hover === i ? "#EDEBE5" : "transparent"} rx="4" />
              {h > 0 && (
                <path d={`M${x0},${y(0)}v${-(h - r)}q0,${-r} ${r},${-r}h${barra - 2 * r}q${r},0 ${r},${r}v${h - r}z`}
                  fill={x.futuro ? "url(#hachura-futuro)" : cor} opacity={apagado ? 0.35 : 1}
                  stroke={sel ? COR.texto : x.futuro ? cor : "none"} strokeWidth={sel ? 1.5 : x.futuro ? 1 : 0} />
              )}
              {mostrarValor && x.valor > 0 && (
                <text x={cx} y={y(x.valor) - 6} textAnchor="middle" fontSize="10.5" fontWeight={sel ? 700 : 600} fill={apagado ? "#94979F" : COR.texto}>{brlCurto(x.valor)}</text>
              )}
              <text x={cx} y={altura - 9} textAnchor="middle" fontSize="11" fontWeight={sel ? 700 : 400} fill={sel ? COR.texto : COR.eixo}>{nomeMes(x.mes)}</text>
            </g>
          );
        })}
      </svg>
      {hover !== null && meses[hover] && (
        <Tooltip x={m.l + grupo * hover + grupo / 2} y={y(meses[hover].valor)} largura={w}>
          <div className="font-medium mb-1">{nomeMes(meses[hover].mes)}{meses[hover].futuro ? " · a vencer" : ""}</div>
          {(meses[hover].detalhe || []).map(([rot, v]) => (
            <div key={rot} className="flex justify-between gap-4"><span className="text-neutro-600">{rot}</span><b className="tnum">{brlC(v)}</b></div>
          ))}
          <div className="mt-1 border-t pt-1 flex justify-between gap-4"><span>{rotuloSerie}</span><b className="tnum">{brlC(meses[hover].valor)}</b></div>
          {onSelecionar && <div className="mt-1 text-[10px] text-neutro-400">clique para {selecionado === meses[hover].mes ? "ver todos os meses" : "ver só este mês"}</div>}
        </Tooltip>
      )}
    </div>
  );
}
