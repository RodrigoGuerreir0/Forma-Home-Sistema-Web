"use client";
import { MOLA } from "@/lib/movimento";

/**
 * Seletor segmentado com a pílula deslizando até a opção escolhida (o mesmo do pincel da tela de Usuários).
 * opcoes: [{ valor, label, icon?, ativo?: "classes da pílula quando escolhida", texto?: "classes do texto escolhido" }]
 * tamanho: "sm" | "md". A largura de cada opção é igual (grid), então a pílula só precisa andar por índice.
 */
export function PillSelect({ opcoes, valor, onChange, rotulo, testid, tamanho = "md", className = "" }) {
  const i = Math.max(0, opcoes.findIndex((o) => o.valor === valor));
  const sel = opcoes[i];
  const n = opcoes.length;
  const alt = tamanho === "sm" ? "h-7 text-xs" : "h-9 text-sm";
  return (
    <div role="radiogroup" aria-label={rotulo} data-testid={testid}
      className={`relative grid rounded-xl bg-neutro-100 p-1 ${className}`} style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
      <span aria-hidden className={`absolute top-1 bottom-1 left-1 rounded-lg transition-all duration-300 ${sel?.ativo || "bg-white shadow-sm"}`}
        style={{ width: `calc((100% - 0.5rem) / ${n})`, transform: `translateX(${i * 100}%)`, transitionTimingFunction: MOLA }} />
      {opcoes.map((o) => {
        const Ic = o.icon;
        const ativo = o.valor === valor;
        return (
          <button key={String(o.valor)} type="button" role="radio" aria-checked={ativo} onClick={() => onChange(o.valor)}
            data-testid={testid ? `${testid}-${o.valor}` : undefined}
            className={`relative z-10 flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 font-semibold transition-colors duration-300 ${alt}
              ${ativo ? o.texto || "text-neutro-900" : "text-neutro-500 hover:text-neutro-800"}`}>
            {Ic && <Ic className="h-4 w-4 shrink-0" />}<span className="truncate">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
