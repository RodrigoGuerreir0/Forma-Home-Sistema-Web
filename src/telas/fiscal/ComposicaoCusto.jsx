"use client";
import { brl } from "@/lib/format";

/** Partes do custo de uma NF-e lida por parseNFe: produtos, frete, seguro/outras, IPI, ICMS ST e desconto. */
export function partesCusto(nota) {
  const produtos = nota.itens.reduce((s, i) => s + i.vProd, 0);
  return [
    { chave: "produtos", rotulo: "Produtos", valor: produtos, cor: "bg-brand-500", ponto: "bg-brand-500" },
    { chave: "frete", rotulo: "Frete", valor: nota.v_frete || 0, cor: "bg-argila-400", ponto: "bg-argila-400" },
    { chave: "outras", rotulo: "Seguro e outras", valor: (nota.v_seg || 0) + (nota.v_outro || 0), cor: "bg-neutro-400", ponto: "bg-neutro-400" },
    { chave: "ipi", rotulo: "IPI", valor: nota.v_ipi || 0, cor: "bg-amber-400", ponto: "bg-amber-400" },
    { chave: "st", rotulo: "ICMS ST", valor: nota.v_st || 0, cor: "bg-red-400", ponto: "bg-red-400" },
  ];
}

const LISTRA = { backgroundImage: "repeating-linear-gradient(135deg, rgba(22,163,74,.55) 0 4px, rgba(255,255,255,.7) 4px 8px)" };

/**
 * Barra empilhada da composição do custo. O desconto aparece listrado no fim: é a parte que sai do total.
 * total: valor final que vira custo (soma dos custos rateados).
 */
export function ComposicaoCusto({ nota, total, testid = "composicao-custo", compacto = false }) {
  const partes = partesCusto(nota);
  const bruto = partes.reduce((s, p) => s + p.valor, 0);
  const desc = nota.v_desc || 0;
  const base = bruto > 0 ? bruto : 1;
  return (
    <div className="space-y-2" data-testid={testid}>
      <div className="relative h-3 rounded-full bg-neutro-100 overflow-hidden flex" role="img"
        aria-label={partes.filter((p) => p.valor > 0).map((p) => `${p.rotulo} ${brl(p.valor)}`).join(", ") + (desc > 0 ? `, desconto ${brl(desc)}` : "")}>
        {partes.map((p, i) => p.valor > 0 && (
          <div key={p.chave} title={`${p.rotulo}: ${brl(p.valor)}`}
            className={`h-full ${p.cor} ${i > 0 ? "border-l-2 border-white" : ""} origin-left animate-in fade-in slide-in-from-left-3 fill-mode-both duration-700`}
            style={{ width: `${(p.valor / base) * 100}%`, animationDelay: `${i * 80}ms` }} />
        ))}
        {desc > 0 && (
          <div title={`Desconto: −${brl(desc)}`} className="absolute inset-y-0 right-0 border-l-2 border-green-600 animate-in fade-in duration-700 fill-mode-both"
            style={{ ...LISTRA, width: `${Math.min(100, (desc / base) * 100)}%`, animationDelay: "500ms" }} />
        )}
      </div>
      <div className={`flex flex-wrap gap-x-4 gap-y-1 ${compacto ? "text-[11px]" : "text-xs"} text-neutro-600 tnum`}>
        {partes.map((p) => (p.valor > 0 || p.chave === "produtos") && (
          <span key={p.chave} className="flex items-center gap-1.5" data-testid={`${testid}-${p.chave}`}>
            <span className={`h-2 w-2 rounded-full ${p.ponto}`} />{p.rotulo} <b className="text-neutro-800">{brl(p.valor)}</b>
          </span>
        ))}
        {desc > 0 && (
          <span className="flex items-center gap-1.5" data-testid={`${testid}-desconto`}>
            <span className="h-2 w-2 rounded-full" style={LISTRA} />Desconto <b className="text-green-700">−{brl(desc)}</b>
          </span>
        )}
        {total != null && (
          <span className="ml-auto flex items-center gap-1.5">= <b className="text-neutro-900">{brl(total)}</b></span>
        )}
      </div>
    </div>
  );
}
