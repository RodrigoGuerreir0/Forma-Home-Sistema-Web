"use client";
import { brl } from "@/lib/format";
import { MOLA } from "@/lib/movimento";

/**
 * Barra do CMV empilhada: cada insumo (e a mão de obra e o corte) é um pedaço proporcional ao custo.
 * partes: [{ chave, rotulo, valor, cor }]. foco: chave destacada (as outras ficam apagadas); onFoco(chave|null).
 * Mudar uma quantidade anima a largura do pedaço.
 */
export function BarraCmv({ partes, foco, onFoco, altura = "h-3", testid }) {
  const total = partes.reduce((s, p) => s + Math.max(0, p.valor || 0), 0);
  return (
    <div className={`flex w-full gap-0.5 overflow-hidden rounded-full bg-neutro-100 ${altura}`} data-testid={testid} onMouseLeave={() => onFoco?.(null)}>
      {total > 0 && partes.filter((p) => p.valor > 0).map((p) => (
        <span key={p.chave} data-parte={p.chave} title={`${p.rotulo}: ${brl(p.valor)} (${Math.round((p.valor / total) * 100)}%)`}
          onMouseEnter={() => onFoco?.(p.chave)}
          className={`h-full first:rounded-l-full last:rounded-r-full transition-[width,opacity] duration-500 ${p.cor} ${foco && foco !== p.chave ? "opacity-25" : "opacity-100"}`}
          style={{ width: `${(p.valor / total) * 100}%`, minWidth: 3, transitionTimingFunction: MOLA }} />
      ))}
    </div>
  );
}

/** Mini barra para a lista: insumos, mão de obra e corte. */
export function BarraCustoMini({ p }) {
  const total = p.cmv_unitario;
  if (!total) return <div className="h-1 w-full rounded-full bg-neutro-100" />;
  const pct = (v) => `${Math.max(v > 0 ? 4 : 0, (v / total) * 100)}%`;
  return (
    <div className="flex h-1 w-full gap-px overflow-hidden rounded-full bg-neutro-100" title={`Insumos ${brl(p.custo_insumos)} · Mão de obra ${brl(p.mao_de_obra)} · Corte ${brl(p.corte_isopor)}`}>
      <span className="bg-brand-600" style={{ width: pct(p.custo_insumos) }} />
      {p.mao_de_obra > 0 && <span className="bg-argila-400" style={{ width: pct(p.mao_de_obra) }} />}
      {p.corte_isopor > 0 && <span className="bg-green-500" style={{ width: pct(p.corte_isopor) }} />}
    </div>
  );
}
