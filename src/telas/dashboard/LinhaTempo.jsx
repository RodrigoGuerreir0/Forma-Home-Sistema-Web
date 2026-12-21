"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { COR, brlC, brlCurto, diaMes } from "@/components/graficos";
import { useMontado } from "./comum";

function useLargura() {
  const ref = useRef(null);
  const [w, setW] = useState(640);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.floor(e.contentRect.width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

function escalaY(min, max, n = 4) {
  if (min === max) { min -= 1; max += 1; }
  const bruto = (max - min) / n;
  const mag = 10 ** Math.floor(Math.log10(bruto));
  const passo = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((p) => p >= bruto) || bruto;
  const lo = Math.floor(min / passo) * passo;
  const hi = Math.ceil(max / passo) * passo;
  const ticks = [];
  for (let v = lo; v <= hi + passo / 2; v += passo) ticks.push(Math.round(v * 100) / 100);
  return { lo, hi, ticks };
}

/**
 * Gotas de vencimento a partir da projeção: cada queda do saldo previsto é uma conta (ou várias) vencendo naquele dia.
 * No dia de hoje a queda inclui as vencidas e não pagas (a projeção já começa descontando-as).
 */
export function gotasDaProjecao(saldoHoje, projecao, vencidas = [], proximas = []) {
  if (!projecao?.length) return [];
  const g = [];
  projecao.forEach((p, i) => {
    const antes = i === 0 ? saldoHoje : projecao[i - 1].saldo;
    const valor = Math.round((antes - p.saldo) * 100) / 100;
    if (valor <= 0.004) return;
    const itens = [...(i === 0 ? vencidas : []), ...proximas.filter((c) => c.vencimento === p.data)];
    g.push({ data: p.data, valor, itens, atrasada: i === 0 && vencidas.length > 0 });
  });
  return g;
}

/**
 * Linha do tempo única do caixa: saldo real dos últimos 90 dias, pino HOJE e a projeção dos próximos 30
 * (só contas a pagar). Marca o dia em que o saldo previsto fica negativo e põe gotas nos vencimentos.
 */
export function LinhaTempoCaixa({ passado, projecao, gotas = [], altura = 260, testid = "linha-tempo-caixa" }) {
  const [ref, w] = useLargura();
  const [hover, setHover] = useState(null);
  const montado = useMontado();
  const estreito = w < 480;
  const m = { t: 30, r: 14, b: 44, l: estreito ? 48 : 64 };
  const iw = w - m.l - m.r;
  const ih = altura - m.t - m.b;

  // série única: passado (real) + futuro (previsto, a partir de amanhã)
  const iHoje = passado.length - 1;
  const futuro = useMemo(() => (projecao ? projecao.slice(1) : []), [projecao]);
  const pontos = useMemo(
    () => [...passado.map((p) => ({ ...p, previsto: false })), ...futuro.map((p) => ({ ...p, previsto: true }))],
    [passado, futuro],
  );
  const n = pontos.length;
  const hojeProj = projecao?.[0]?.saldo;
  const vals = [...pontos.map((p) => p.saldo), ...(hojeProj != null ? [hojeProj] : [])];
  const { lo, hi, ticks } = useMemo(() => escalaY(Math.min(0, ...vals), Math.max(0, ...vals), estreito ? 3 : 4), [vals.join(","), estreito]);
  const x = (i) => m.l + (n <= 1 ? iw / 2 : (i / (n - 1)) * iw);
  const y = (v) => m.t + ih - ((v - lo) / (hi - lo || 1)) * ih;
  const idx = Object.fromEntries(pontos.map((p, i) => [p.data, i]));

  const real = passado.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.saldo).toFixed(1)}`).join("");
  const areaReal = `${real}L${x(iHoje).toFixed(1)},${y(Math.max(lo, 0)).toFixed(1)}L${x(0).toFixed(1)},${y(Math.max(lo, 0)).toFixed(1)}Z`;
  let prev = "";
  let areaPrev = "";
  if (projecao) {
    prev = `M${x(iHoje).toFixed(1)},${y(passado[iHoje].saldo).toFixed(1)}L${x(iHoje).toFixed(1)},${y(hojeProj).toFixed(1)}`
      + futuro.map((p, k) => `L${x(iHoje + 1 + k).toFixed(1)},${y(p.saldo).toFixed(1)}`).join("");
    areaPrev = `${prev}L${x(n - 1).toFixed(1)},${y(Math.max(lo, 0)).toFixed(1)}L${x(iHoje).toFixed(1)},${y(Math.max(lo, 0)).toFixed(1)}Z`;
  }
  // primeiro dia previsto com saldo negativo (hoje conta, se as vencidas já levam o saldo para baixo de zero)
  const negativo = projecao ? projecao.find((p) => p.saldo < 0) : null;
  const iNeg = negativo ? idx[negativo.data] ?? iHoje : null;

  // rótulos do eixo X: alguns dias + o HOJE fica no pino
  const passoX = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / (estreito ? 62 : 74)))));
  const rotulosX = pontos.map((p, i) => i).filter((i) => i % passoX === 0 && Math.abs(i - iHoje) * (iw / Math.max(1, n - 1)) > 34);

  const mover = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - r.left - m.l) / iw) * (n - 1));
    setHover(Math.min(n - 1, Math.max(0, i)));
  };
  const gotaDe = (data) => gotas.find((g) => g.data === data);
  const ph = hover != null ? pontos[hover] : null;
  const gh = ph ? gotaDe(ph.data) : null;
  const yBase = m.t + ih;
  const cHoje = y(passado[iHoje].saldo);
  const idGrad = `grad-${testid}`.replace(/\W/g, "");

  return (
    <div ref={ref} className="relative w-full select-none" data-testid={testid}>
      <svg width={w} height={altura} onPointerMove={mover} onPointerLeave={() => setHover(null)} role="img"
        aria-label={`Saldo dos últimos ${passado.length} dias${projecao ? " e previsão dos próximos 30" : ""}`}>
        <defs>
          <linearGradient id={idGrad} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={COR.saldo} stopOpacity="0.24" />
            <stop offset="100%" stopColor={COR.saldo} stopOpacity="0.02" />
          </linearGradient>
          <clipPath id={`${idGrad}-neg`}><rect x={m.l} y={y(0)} width={iw} height={Math.max(0, yBase - y(0))} /></clipPath>
        </defs>

        {/* faixa do futuro */}
        {projecao && <rect x={x(iHoje)} y={m.t} width={x(n - 1) - x(iHoje)} height={ih} fill="#F3F5FD" />}

        {ticks.map((t) => (
          <g key={t}>
            <line x1={m.l} x2={w - m.r} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#94979F" : COR.grade} strokeDasharray={t === 0 ? "" : "3 3"} />
            <text x={m.l - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize="11" fill={COR.eixo}>{brlCurto(t)}</text>
          </g>
        ))}
        {rotulosX.map((i) => (
          <text key={pontos[i].data} x={x(i)} y={altura - 6} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} fontSize="11"
            fill={pontos[i].previsto ? "#7B8FD9" : COR.eixo}>{diaMes(pontos[i].data)}</text>
        ))}

        {/* real: área + linha que se desenha ao entrar */}
        <path d={areaReal} fill={`url(#${idGrad})`} className="transition-opacity duration-700" opacity={montado ? 1 : 0} />
        <path d={real} fill="none" stroke={COR.saldo} strokeWidth="2.25" strokeLinejoin="round" pathLength="1"
          strokeDasharray="1" style={{ strokeDashoffset: montado ? 0 : 1, transition: "stroke-dashoffset 1100ms ease-out" }} />
        <path d={real} fill="none" stroke={COR.negativo} strokeWidth="2.25" strokeLinejoin="round" clipPath={`url(#${idGrad}-neg)`}
          className="transition-opacity duration-500" opacity={montado ? 1 : 0} style={{ transitionDelay: "800ms" }} />

        {/* previsto: tracejado, aparece depois da linha real */}
        {projecao && (
          <g data-testid="grafico-projecao" className="transition-opacity duration-500" opacity={montado ? 1 : 0} style={{ transitionDelay: "900ms" }}>
            <path d={areaPrev} fill={COR.saldo} opacity="0.06" />
            <path d={prev} fill="none" stroke={COR.saldo} strokeWidth="2" strokeDasharray="5 4" strokeLinejoin="round" />
            <path d={prev} fill="none" stroke={COR.negativo} strokeWidth="2" strokeDasharray="5 4" strokeLinejoin="round" clipPath={`url(#${idGrad}-neg)`} />
          </g>
        )}

        {/* gotas nos vencimentos */}
        {gotas.map((g, k) => {
          const i = idx[g.data];
          if (i == null) return null;
          const gx = x(i);
          return (
            <g key={g.data} transform={`translate(${gx.toFixed(1)},${yBase + 10})`} data-testid="gota-vencimento"
              className="transition-opacity duration-300" opacity={montado ? 1 : 0} style={{ transitionDelay: `${1000 + k * 40}ms` }}>
              <path d="M0,-7 C2.6,-3.4 4.2,-1.2 4.2,1.2 A4.2,4.2 0 0 1 -4.2,1.2 C-4.2,-1.2 -2.6,-3.4 0,-7Z"
                fill={g.atrasada ? COR.negativo : COR.saidas} stroke="#fff" strokeWidth="1" />
            </g>
          );
        })}

        {/* fica negativo em ... */}
        {negativo && iNeg != null && (
          <g data-testid="marca-negativo">
            <line x1={x(iNeg)} x2={x(iNeg)} y1={m.t - 4} y2={yBase} stroke={COR.negativo} strokeDasharray="2 3" />
            <circle cx={x(iNeg)} cy={y(negativo.saldo)} r="4" fill={COR.negativo} stroke="#fff" strokeWidth="1.5" />
          </g>
        )}

        {/* pino HOJE */}
        <g data-testid="pino-hoje">
          <line x1={x(iHoje)} x2={x(iHoje)} y1={m.t - 6} y2={yBase} stroke={COR.texto} strokeWidth="1.25" />
          <circle cx={x(iHoje)} cy={cHoje} r="9" fill={COR.saldo} opacity="0.35" className="motion-safe:animate-ping"
            style={{ transformBox: "fill-box", transformOrigin: "center" }} />
          <circle cx={x(iHoje)} cy={cHoje} r="5" fill={COR.saldo} stroke="#fff" strokeWidth="2" />
          <g transform={`translate(${Math.min(Math.max(x(iHoje), m.l + 22), w - m.r - 22)},${m.t - 16})`}>
            <rect x="-22" y="-9" width="44" height="18" rx="9" fill={COR.texto} />
            <text textAnchor="middle" dy="0.35em" fontSize="10" fontWeight="700" fill="#fff" letterSpacing="0.06em">HOJE</text>
          </g>
        </g>

        {hover !== null && ph && (
          <g pointerEvents="none">
            <line x1={x(hover)} x2={x(hover)} y1={m.t} y2={yBase} stroke="#94979F" />
            <circle cx={x(hover)} cy={y(ph.saldo)} r="4.5" fill={ph.saldo < 0 ? COR.negativo : COR.saldo} stroke="#fff" strokeWidth="2" />
          </g>
        )}
      </svg>

      {/* rótulo do dia negativo, em HTML para quebrar bem no celular */}
      {negativo && iNeg != null && (
        <span className="pointer-events-none absolute top-0 rounded-full bg-red-600 px-2 py-0.5 text-[10.5px] font-semibold text-white shadow-sm whitespace-nowrap animate-in fade-in zoom-in-95 fill-mode-both duration-500"
          style={{
            animationDelay: "1100ms",
            ...(x(iNeg) > w - 150 ? { right: Math.max(0, w - x(iNeg) - 8) } : { left: Math.max(0, x(iNeg) - 8) }),
            // não encosta no HOJE quando os dois estão perto
            top: Math.abs(x(iNeg) - x(iHoje)) < 90 ? m.t + 4 : 2,
          }}
          data-testid="aviso-negativo-grafico">
          fica negativo em {diaMes(negativo.data)}
        </span>
      )}

      {hover !== null && ph && (
        <div className="pointer-events-none absolute z-10 rounded-md border bg-white px-3 py-2 text-xs shadow-md whitespace-nowrap max-w-[260px]"
          style={{
            left: x(hover) > w - 200 ? undefined : x(hover) + 12,
            right: x(hover) > w - 200 ? w - x(hover) + 12 : undefined,
            top: Math.max(0, y(ph.saldo) - 10),
          }}>
          <div className="text-neutro-500">
            {hover === iHoje ? "Hoje · " : ""}{diaMes(ph.data)}/{ph.data.slice(0, 4)}{ph.previsto ? " · previsto" : ""}
          </div>
          <div className="font-semibold tnum" style={{ color: ph.saldo < 0 ? COR.negativo : COR.texto }}>
            {ph.previsto ? "Saldo previsto" : "Saldo"}: {brlC(ph.saldo)}
          </div>
          {hover === iHoje && hojeProj != null && hojeProj !== ph.saldo && (
            <div className="tnum text-neutro-600">Após contas de hoje e vencidas: <b style={{ color: hojeProj < 0 ? COR.negativo : COR.texto }}>{brlC(hojeProj)}</b></div>
          )}
          {gh && (
            <div className="mt-1 border-t pt-1">
              <div className="flex items-center gap-1.5 font-medium" style={{ color: gh.atrasada ? COR.negativo : COR.saidas }}>
                <span className="h-2 w-2 rounded-full" style={{ background: gh.atrasada ? COR.negativo : COR.saidas }} />
                {gh.atrasada ? "Vencidas + hoje" : "Vence"}: <span className="tnum">{brlC(gh.valor)}</span>
              </div>
              {gh.itens.slice(0, 3).map((c) => (
                <div key={c.id} className="truncate text-neutro-600">{c.descricao} · <span className="tnum">{brlC(c.valor)}</span></div>
              ))}
              {gh.itens.length > 3 && <div className="text-neutro-400">+ {gh.itens.length - 3} conta(s)</div>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
