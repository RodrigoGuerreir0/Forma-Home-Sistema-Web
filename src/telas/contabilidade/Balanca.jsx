import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { brl } from "@/lib/format";
import { MOLA } from "@/lib/movimento";

/**
 * Balança Débito × Crédito do balancete: o braço pende para o lado mais pesado e a balança treme quando não fecha.
 * fecha: débitos = créditos e saldos devedores = saldos credores (tolerância de 5 centavos, como antes).
 */
export function Balanca({ totais }) {
  const { debitos, creditos, saldos_devedores: dev, saldos_credores: cre } = totais;
  const fecha = Math.abs(debitos - creditos) < 0.05 && Math.abs(dev - cre) < 0.05;
  const maior = Math.max(debitos, creditos, 1);
  // ângulo do braço: positivo = lado direito (créditos) desce
  const ang = fecha ? 0 : Math.max(-12, Math.min(12, ((creditos - debitos) / maior) * 120 || (cre - dev > 0 ? 4 : -4)));
  const L = 70, cx = 100, cy = 30;
  const dy = Math.sin((ang * Math.PI) / 180) * L;
  const trans = { transition: `transform 900ms ${MOLA}` };
  const cor = fecha ? "#1F9D74" : "#C42B3A";
  const prato = (x, desloc, rot) => (
    <g style={{ ...trans, transform: `translateY(${desloc}px)` }}>
      <line x1={x} x2={x - 18} y1={cy} y2={cy + 34} stroke="#94979F" strokeWidth="1.2" />
      <line x1={x} x2={x + 18} y1={cy} y2={cy + 34} stroke="#94979F" strokeWidth="1.2" />
      <path d={`M${x - 24},${cy + 34} Q${x},${cy + 50} ${x + 24},${cy + 34} Z`} fill={fecha ? "#E8F6F0" : "#FBEAEC"} stroke={cor} strokeWidth="1.5" />
      <text x={x} y={cy + 64} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#5F6470">{rot}</text>
    </g>
  );
  return (
    <div className="flex items-center gap-4 rounded-2xl border bg-card p-3 pr-5 animate-in fade-in slide-in-from-bottom-2 duration-500" data-testid="balancete-balanca" data-fecha={fecha ? "sim" : "nao"}>
      <div key={`${debitos}|${creditos}|${dev}|${cre}`} className={fecha ? "" : "animate-tremer"}>
        <svg width="200" height="104" viewBox="0 0 200 104" role="img" aria-label={fecha ? "Balança equilibrada: débitos iguais aos créditos" : "Balança desequilibrada: débitos e créditos não batem"}>
          <path d={`M${cx},${cy} L${cx - 14},100 L${cx + 14},100 Z`} fill="#E7E4DD" />
          <rect x={cx - 30} y="98" width="60" height="4" rx="2" fill="#94979F" />
          <g style={{ ...trans, transform: `rotate(${ang}deg)`, transformOrigin: `${cx}px ${cy}px` }}>
            <rect x={cx - L - 4} y={cy - 2.5} width={2 * L + 8} height="5" rx="2.5" fill={cor} />
          </g>
          <circle cx={cx} cy={cy} r="5" fill="#fff" stroke={cor} strokeWidth="2" />
          {prato(cx - L, -dy, "D")}
          {prato(cx + L, dy, "C")}
        </svg>
      </div>
      <div className="min-w-0 space-y-1 text-sm">
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${fecha ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"}`} data-testid="balancete-status">
          {fecha ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
          {fecha ? "Balancete fechado: débitos = créditos" : "Débitos e créditos não batem"}
        </span>
        <div className="grid grid-cols-[auto_auto] gap-x-3 text-xs text-neutro-600 tnum">
          <span>Débitos</span><b className="text-right text-neutro-900">{brl(debitos)}</b>
          <span>Créditos</span><b className="text-right text-neutro-900">{brl(creditos)}</b>
          {!fecha && <><span className="text-red-700">Diferença</span><b className="text-right text-red-700">{brl(Math.abs(debitos - creditos) >= 0.05 ? debitos - creditos : dev - cre)}</b></>}
        </div>
      </div>
    </div>
  );
}
