"use client";
import { useEffect, useRef, useState } from "react";
import { COR, brlC, brlCurto, nomeMes } from "@/components/graficos";
import { useMontado } from "./comum";

export const SERIES_CMV = [
  { chave: "cmv", nome: "CMV", cor: COR.saldo },
  { chave: "consumo", nome: "Uso e consumo", cor: COR.saidas },
  { chave: "perdas", nome: "Perdas", cor: COR.negativo },
];

/**
 * Barras empilhadas por mês (CMV + uso e consumo + perdas). O mês escolhido fica destacado;
 * clicar numa barra escolhe aquele mês no seletor.
 */
export function BarrasCmv({ meses, selecionado, onSelecionar, altura = 200, testid = "estoque-cmv-barras" }) {
  const ref = useRef(null);
  const [w, setW] = useState(480);
  const [hover, setHover] = useState(null);
  const montado = useMontado();
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, Math.floor(e.contentRect.width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  const m = { t: 20, r: 6, b: 24, l: 6 };
  const iw = w - m.l - m.r;
  const ih = altura - m.t - m.b;
  const total = (x) => SERIES_CMV.reduce((t, s) => t + (x[s.chave] || 0), 0);
  const max = Math.max(1, ...meses.map(total));
  const grupo = iw / Math.max(1, meses.length);
  const barra = Math.max(10, Math.min(44, grupo * 0.56));
  const h = (v) => (v / max) * ih;
  const base = m.t + ih;

  return (
    <div ref={ref} className="relative w-full select-none" data-testid={testid}>
      <svg width={w} height={altura} role="img" aria-label="CMV, uso e consumo e perdas por mês">
        <line x1={m.l} x2={w - m.r} y1={base} y2={base} stroke="#94979F" />
        {meses.map((x, i) => {
          const cx = m.l + grupo * i + grupo / 2;
          const sel = x.mes === selecionado;
          const t = total(x);
          let acc = 0;
          return (
            <g key={x.mes} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onClick={() => onSelecionar?.(x.mes)}
              style={{ cursor: onSelecionar ? "pointer" : "default" }} data-testid={`cmv-mes-${x.mes}`}>
              <rect x={m.l + grupo * i + 2} y={m.t - 18} width={grupo - 4} height={ih + 18} rx="6" fill={hover === i || sel ? "#EDEBE5" : "transparent"} opacity={sel && hover !== i ? 0.55 : 1} />
              {SERIES_CMV.map((s, k) => {
                const v = x[s.chave] || 0;
                if (!v) return null;
                const hh = montado ? Math.max(1.5, h(v)) : 0;
                const yy = base - (montado ? h(acc) : 0) - hh;
                acc += v;
                return (
                  <rect key={s.chave} x={cx - barra / 2} width={barra} y={yy} height={hh} rx="2" fill={s.cor} opacity={sel || !selecionado ? 1 : 0.55}
                    style={{ y: yy, height: hh, transition: `height 650ms ease-out ${i * 60 + k * 90}ms, y 650ms ease-out ${i * 60 + k * 90}ms, opacity 300ms` }} />
                );
              })}
              {t > 0 && grupo >= 44 && (
                <text x={cx} y={base - h(t) - 6} textAnchor="middle" fontSize="10.5" fontWeight={sel ? 700 : 600} fill={COR.texto}
                  className="transition-opacity duration-500" opacity={montado ? 1 : 0} style={{ transitionDelay: "500ms" }}>{brlCurto(t)}</text>
              )}
              <text x={cx} y={altura - 7} textAnchor="middle" fontSize="11" fontWeight={sel ? 700 : 400} fill={sel ? COR.texto : COR.eixo}>{nomeMes(x.mes)}</text>
            </g>
          );
        })}
      </svg>
      {hover !== null && meses[hover] && (
        <div className="pointer-events-none absolute z-10 rounded-md border bg-white px-3 py-2 text-xs shadow-md whitespace-nowrap"
          style={{
            left: m.l + grupo * hover + grupo / 2 > w - 170 ? undefined : m.l + grupo * hover + grupo / 2 + 12,
            right: m.l + grupo * hover + grupo / 2 > w - 170 ? w - (m.l + grupo * hover + grupo / 2) + 12 : undefined,
            top: 0,
          }}>
          <div className="font-medium mb-1">{nomeMes(meses[hover].mes)}</div>
          {SERIES_CMV.map((s) => (
            <div key={s.chave} className="flex items-center justify-between gap-4">
              <span className="inline-flex items-center gap-1.5 text-neutro-600"><span className="h-2 w-2 rounded-sm" style={{ background: s.cor }} />{s.nome}</span>
              <b className="tnum">{brlC(meses[hover][s.chave])}</b>
            </div>
          ))}
          <div className="mt-1 border-t pt-1 flex justify-between gap-4"><span>Total</span><b className="tnum">{brlC(total(meses[hover]))}</b></div>
          {onSelecionar && meses[hover].mes !== selecionado && <div className="mt-1 text-[10px] text-neutro-400">clique para escolher este mês</div>}
        </div>
      )}
    </div>
  );
}
