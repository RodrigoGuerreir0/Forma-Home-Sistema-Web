import { useState } from "react";
import { brl } from "@/lib/format";
import { COR, brlCurto, Legenda } from "@/components/graficos";
import { MOLA } from "@/lib/movimento";

const listras = (cor) => ({ backgroundImage: `repeating-linear-gradient(45deg, ${cor} 0 3px, ${cor}55 3px 6px)` });
const CORES = { custo: COR.saidas, total: COR.saldo, receita: COR.entradas };

/** Monta os degraus: insumos + mão de obra + corte − devoluções = CMV; faturamento − CMV das vendas = margem. */
function degraus(t) {
  const cmv = [];
  let nivel = 0;
  const soma = (rotulo, v, explica) => { if (v > 0) { cmv.push({ rotulo, de: nivel, ate: nivel + v, valor: v, tipo: "custo", sinal: "+", explica }); nivel += v; } };
  soma("Insumos", t.insumos, "Insumos da ficha técnica dos produtos vendidos");
  soma("Mão de obra", t.mao_de_obra, "Montagem de cada produto vendido");
  soma("Corte do isopor", t.corte_isopor, "Corte do isopor dos produtos vendidos");
  if (t.devolucoes > 0) { cmv.push({ rotulo: "Devoluções", de: nivel, ate: nivel - t.devolucoes, valor: -t.devolucoes, tipo: "custo", sinal: "−", menos: true, explica: "Insumos que voltaram em devoluções de venda" }); nivel -= t.devolucoes; }
  cmv.push({ rotulo: "CMV", de: 0, ate: t.cmv, valor: t.cmv, tipo: "total", sinal: "=", explica: "Custo das mercadorias vendidas no período" });
  const margem = [];
  if (t.faturamento_com_baixa > 0) {
    margem.push({ rotulo: "Faturamento", de: 0, ate: t.faturamento_com_baixa, valor: t.faturamento_com_baixa, tipo: "receita", explica: "Notas de venda que deram baixa no estoque (base da margem)" });
    margem.push({ rotulo: "CMV das vendas", de: t.faturamento_com_baixa, ate: t.faturamento_com_baixa - t.cmv_notas, valor: -t.cmv_notas, tipo: "custo", sinal: "−", menos: true, explica: "CMV só das vendas com nota (sem baixas manuais)" });
    margem.push({ rotulo: "Margem bruta", de: 0, ate: t.margem_bruta, valor: t.margem_bruta, tipo: "total", sinal: "=", explica: `${String(t.margem_percentual ?? 0).replace(".", ",")}% do faturamento com baixa` });
  }
  return { cmv, margem };
}

function Coluna({ d, lo, hi, i, onFoco, foco }) {
  const esc = (v) => ((v - lo) / (hi - lo || 1)) * 100;
  const base = esc(Math.min(d.de, d.ate));
  const alt = Math.max(esc(Math.max(d.de, d.ate)) - base, 0.6);
  const neg = d.tipo === "total" && d.valor < 0;
  const cor = neg ? COR.negativo : CORES[d.tipo];
  const ativo = foco === d.rotulo;
  return (
    <div className="relative flex min-w-0 flex-1 flex-col items-center" onMouseEnter={() => onFoco(d.rotulo)} onMouseLeave={() => onFoco(null)}
      data-testid={`cmv-cascata-${d.rotulo.toLowerCase().replace(/\s+/g, "-")}`}>
      <div className="relative h-48 w-full">
        {/* valor acima da barra */}
        <span className="absolute inset-x-0 text-center text-[10px] sm:text-xs font-semibold tnum text-neutro-700 animate-in fade-in fill-mode-both duration-500"
          style={{ bottom: `calc(${base + alt}% + 4px)`, animationDelay: `${300 + i * 120}ms` }}>
          {d.sinal === "−" ? "−" : ""}{brlCurto(Math.abs(d.valor))}
        </span>
        <div className="absolute inset-x-0 flex justify-center" style={{ bottom: `${base}%`, height: `${alt}%` }}>
          <div className={`h-full w-[70%] max-w-14 rounded-[4px] animate-in fade-in slide-in-from-bottom-4 fill-mode-both duration-500 ${ativo ? "ring-2 ring-offset-1 ring-neutro-300" : ""}`}
            style={{ background: d.menos ? undefined : cor, ...(d.menos ? listras(cor) : {}), animationDelay: `${i * 120}ms`, animationTimingFunction: MOLA }} />
        </div>
      </div>
      <span className={`mt-1.5 w-full text-center text-[10px] sm:text-xs leading-tight line-clamp-2 ${d.tipo === "total" ? "font-semibold text-neutro-900" : "text-neutro-600"}`}>
        {d.sinal && d.sinal !== "+" ? `${d.sinal} ` : d.sinal === "+" && i > 0 ? "+ " : ""}{d.rotulo}
      </span>
    </div>
  );
}

/** Cascata do CMV até a margem. */
export function CascataCmv({ t }) {
  const [foco, setFoco] = useState(null);
  const { cmv, margem } = degraus(t);
  const todos = [...cmv, ...margem];
  if (!(t.insumos + t.mao_de_obra + t.corte_isopor) && !margem.length) return <p className="text-sm text-neutro-500 py-4">Sem vendas com baixa no período.</p>;
  const lo = Math.min(0, ...todos.flatMap((d) => [d.de, d.ate]));
  const hi = Math.max(0, ...todos.flatMap((d) => [d.de, d.ate]));
  const sel = foco && todos.find((d) => d.rotulo === foco);
  const zero = ((0 - lo) / (hi - lo || 1)) * 100;
  return (
    <div data-testid="cmv-cascata">
      <div className="relative">
        <div className="pointer-events-none absolute inset-x-0 h-px bg-neutro-300" style={{ top: `${(1 - zero / 100) * 12}rem` }} aria-hidden />
        <div className="flex items-start gap-1 sm:gap-2">
          {cmv.map((d, i) => <Coluna key={d.rotulo} d={d} i={i} lo={lo} hi={hi} foco={foco} onFoco={setFoco} />)}
          {margem.length > 0 && <div className="mx-0.5 sm:mx-2 h-48 w-px shrink-0 border-l border-dashed border-neutro-300" aria-hidden />}
          {margem.map((d, i) => <Coluna key={d.rotulo} d={d} i={cmv.length + i} lo={lo} hi={hi} foco={foco} onFoco={setFoco} />)}
        </div>
        {sel && (
          <div className="pointer-events-none absolute left-1/2 top-0 z-10 -translate-x-1/2 rounded-md border bg-white px-3 py-2 text-xs shadow-md animate-in fade-in zoom-in-95 duration-150">
            <div className="font-semibold text-neutro-900">{sel.rotulo}: <span className="tnum">{brl(sel.valor)}</span></div>
            <div className="text-neutro-500">{sel.explica}</div>
          </div>
        )}
      </div>
      <div className="mt-3"><Legenda itens={[["Custo", COR.saidas], ["Total (CMV e margem)", COR.saldo], ...(margem.length ? [["Faturamento", COR.entradas]] : [])]} /></div>
      <p className="mt-1 text-[11px] text-neutro-500">Listrado: o que sai da conta. Passe o mouse em cada degrau para ver o detalhe.</p>
    </div>
  );
}
