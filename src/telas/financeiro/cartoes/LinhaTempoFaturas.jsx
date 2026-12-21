import { useEffect, useRef } from "react";
import { Layers } from "lucide-react";
import { brlCurto } from "@/components/graficos";
import { MOLA } from "@/lib/movimento";
import { mesBR } from "@/telas/financeiro/cartoes/util";

export const TODAS = "__todas";

const PONTO = {
  aberta: "bg-brand-500",
  fechada: "bg-neutro-400",
  futura: "bg-amber-400",
};

/**
 * Faturas em linha do tempo: uma pílula por mês (total, situação e pendências), no lugar do seletor e das sanfonas.
 * meses: [{ mes, valor, status, semCat }]. A fatura atual fica com um anel; a escolhida, preenchida.
 */
export function LinhaTempoFaturas({ meses, valor, atual, onChange }) {
  const trilho = useRef(null);
  // mantém a pílula escolhida visível
  useEffect(() => {
    // rola só o trilho (scrollIntoView rolaria a página inteira junto)
    const t = trilho.current;
    const el = t?.querySelector(`[data-mes="${valor}"]`);
    if (el) t.scrollTo({ left: el.offsetLeft - t.clientWidth / 2 + el.offsetWidth / 2, behavior: "smooth" });
  }, [valor, meses.length]);
  const max = Math.max(1, ...meses.map((m) => m.valor));
  return (
    <div ref={trilho} role="radiogroup" aria-label="Fatura" data-testid="extrato-cartao-fatura"
      className="relative flex gap-2 overflow-x-auto pb-2 -mx-1 px-1 snap-x [scrollbar-width:thin]">
      <Pilula ativo={valor === TODAS} onClick={() => onChange(TODAS)} mes={TODAS} testid="fatura-pill-todas">
        <span className="flex items-center gap-1.5 text-[13px] font-semibold"><Layers className="h-3.5 w-3.5" />Todas</span>
        <span className="text-[11px] opacity-70">{meses.length} fatura(s)</span>
      </Pilula>
      {meses.map((m, i) => {
        const ativo = valor === m.mes;
        return (
          <Pilula key={m.mes} ativo={ativo} atual={m.mes === atual} futura={m.status === "futura"} onClick={() => onChange(m.mes)} mes={m.mes} testid={`fatura-pill-${m.mes}`}
            style={{ animationDelay: `${Math.min(i, 12) * 30}ms` }}>
            <span className="flex items-center gap-1.5 text-[13px] font-semibold capitalize">
              <span className={`h-1.5 w-1.5 rounded-full ${PONTO[m.status]}`} />{mesBR(m.mes)}
              {m.semCat > 0 && <span className={`rounded-full px-1.5 text-[10px] font-bold tnum ${ativo ? "bg-amber-300 text-amber-950" : "bg-amber-100 text-amber-800"}`} title={`${m.semCat} sem categoria`}>{m.semCat}</span>}
            </span>
            <span className="text-[11px] tnum opacity-80">{brlCurto(m.valor)}</span>
            {/* barrinha do tamanho da fatura */}
            <span className={`mt-1 h-1 w-full rounded-full overflow-hidden ${ativo ? "bg-white/20" : "bg-neutro-100"}`}>
              <span className={`block h-full rounded-full transition-all duration-500 ${ativo ? "bg-white/80" : m.status === "futura" ? "bg-amber-300" : "bg-brand-400"}`}
                style={{ width: `${(m.valor / max) * 100}%`, transitionTimingFunction: MOLA }} />
            </span>
          </Pilula>
        );
      })}
    </div>
  );
}

function Pilula({ ativo, atual, futura, onClick, mes, testid, style, children }) {
  return (
    <button type="button" role="radio" aria-checked={ativo} onClick={onClick} data-mes={mes} data-testid={testid}
      className={`snap-start shrink-0 min-w-[92px] flex flex-col items-start rounded-xl border px-3 py-2 text-left transition-all duration-300 active:scale-[.97]
        animate-in fade-in slide-in-from-bottom-2 fill-mode-both
        ${ativo ? "bg-lateral border-lateral text-white shadow-md shadow-lateral/30 -translate-y-0.5" : futura ? "bg-white border-dashed border-amber-300 text-neutro-700 hover:border-amber-400" : "bg-white text-neutro-700 hover:border-brand-300"}
        ${atual && !ativo ? "ring-2 ring-brand-500/40" : ""}`}
      style={{ ...style, transitionTimingFunction: MOLA }}>
      {children}
    </button>
  );
}
