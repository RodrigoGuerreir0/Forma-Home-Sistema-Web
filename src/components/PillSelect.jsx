"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { MOLA } from "@/lib/movimento";

/**
 * Seletor segmentado com a pílula deslizando até a opção escolhida (o mesmo do pincel da tela de Usuários).
 * opcoes: [{ valor, label, icon?, ativo?: "classes da pílula quando escolhida", texto?: "classes do texto escolhido" }]
 * tamanho: "sm" | "md". As opções dividem a largura por igual, mas nunca cortam o texto: se não couber, o seletor rola.
 */
export function PillSelect({ opcoes, valor, onChange, rotulo, testid, tamanho = "md", className = "" }) {
  const caixa = useRef(null);
  const [pilula, setPilula] = useState(null);
  const sel = opcoes.find((o) => o.valor === valor) || opcoes[0];
  const alt = tamanho === "sm" ? "h-7 text-xs" : "h-9 text-sm";

  useLayoutEffect(() => {
    const c = caixa.current;
    const el = c?.querySelector('[aria-checked="true"]');
    if (!el) { setPilula(null); return; }
    const medir = () => setPilula({ x: el.offsetLeft, w: el.offsetWidth });
    medir();
    if (el.offsetLeft < c.scrollLeft || el.offsetLeft + el.offsetWidth > c.scrollLeft + c.clientWidth) {
      c.scrollTo({ left: el.offsetLeft - c.clientWidth / 2 + el.offsetWidth / 2 });
    }
    const ro = new ResizeObserver(medir);
    ro.observe(c);
    return () => ro.disconnect();
  }, [valor, opcoes.length]);

  return (
    <div ref={caixa} role="radiogroup" aria-label={rotulo} data-testid={testid}
      className={`relative grid grid-flow-col auto-cols-[minmax(max-content,1fr)] overflow-x-auto rounded-xl bg-neutro-100 p-1 [scrollbar-width:none] ${className}`}>
      {pilula && (
        <span aria-hidden className={`absolute top-1 bottom-1 left-0 rounded-lg transition-all duration-300 ${sel?.ativo || "bg-white shadow-sm"}`}
          style={{ width: pilula.w, transform: `translateX(${pilula.x}px)`, transitionTimingFunction: MOLA }} />
      )}
      {opcoes.map((o) => {
        const Ic = o.icon;
        const ativo = o.valor === valor;
        return (
          <button key={String(o.valor)} type="button" role="radio" aria-checked={ativo} onClick={() => onChange(o.valor)}
            data-testid={testid ? `${testid}-${o.valor}` : undefined}
            className={`relative z-10 flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 font-semibold transition-colors duration-300 ${alt}
              ${ativo ? o.texto || "text-neutro-900" : "text-neutro-500 hover:text-neutro-800"}`}>
            {Ic && <Ic className="h-4 w-4 shrink-0" />}<span>{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
