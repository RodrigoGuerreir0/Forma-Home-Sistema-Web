import { brl } from "@/lib/format";
import { entrada } from "@/lib/movimento";
import { nomeMes, pctBR } from "./comum";

export const NOMES_CANAL = { "03007331000141": "Mercado Livre", "35635824000112": "Shopee", "27415911000136": "TikTok Shop" };

/** Mesma regra de antes: percentual acima de 45% ou faturou e não teve repasse. */
export const alertaTarifa = (t) => !!t && t.faturado > 0 && (t.percentual > 45 || t.repasses <= 0);

const FAIXAS = [
  ["sem venda", "bg-neutro-50 text-neutro-400 border border-neutro-100"],
  ["até 15%", "bg-brand-100 text-brand-900"],
  ["15 a 25%", "bg-green-100 text-green-900"],
  ["25 a 35%", "bg-green-200 text-green-900"],
  ["35 a 45%", "bg-amber-100 text-amber-900"],
  ["acima de 45% ou sem repasse", "bg-amber-300 text-amber-950"],
];
function faixa(t) {
  if (!t || !(t.faturado > 0)) return FAIXAS[0][1];
  if (alertaTarifa(t)) return FAIXAS[5][1];
  const p = t.percentual ?? 0;
  if (p < 15) return FAIXAS[1][1];
  if (p <= 25) return FAIXAS[2][1];
  if (p <= 35) return FAIXAS[3][1];
  return FAIXAS[4][1];
}

/** Mapa de calor canal × mês: a cor diz se a tarifa do marketplace está no normal (15% a 35% do faturado). */
export function MapaTarifas({ tarifas, mesProvisorio }) {
  const canais = [...new Set(tarifas.map((t) => t.canal))];
  const meses = [...new Set(tarifas.map((t) => t.mes))].sort();
  const tarifa = (c, m) => tarifas.find((t) => t.canal === c && t.mes === m);
  if (!canais.length) return <p className="text-sm text-neutro-500">Nenhuma venda em marketplace no período.</p>;
  return (
    <div className="space-y-3">
      <div className="overflow-x-auto -mx-1 px-1 pb-1">
        <div className="grid gap-1 min-w-fit" style={{ gridTemplateColumns: `7.5rem repeat(${meses.length}, minmax(4.25rem, 1fr))` }} data-testid="tarifas-mapa">
          <span />
          {meses.map((m) => <span key={m} className="pb-0.5 text-center text-[11px] font-medium capitalize text-neutro-500">{nomeMes(m)}{m === mesProvisorio ? "*" : ""}</span>)}
          {canais.map((c, r) => [
            <span key={c} className="sticky left-0 z-10 flex items-center bg-card pr-2 text-xs font-semibold text-neutro-700">{NOMES_CANAL[c] || c}</span>,
            ...meses.map((m, k) => {
              const t = tarifa(c, m);
              const e = entrada(r * meses.length + k, { passo: 18, limite: 60, de: "nada" });
              return (
                <div key={`${c}-${m}`} data-testid={`tarifa-${c}-${m}`} data-alerta={alertaTarifa(t) ? "sim" : "nao"}
                  title={t ? `${NOMES_CANAL[c] || c} · ${nomeMes(m)}\nFaturado ${brl(t.faturado)}\nRepasses ${brl(t.repasses)}\nTarifa ${brl(t.tarifa)}` : "Sem venda"}
                  className={`rounded-lg px-1.5 py-1.5 text-center leading-tight zoom-in-95 ${faixa(t)} ${m === mesProvisorio ? "opacity-70" : ""} ${e.className}`} style={e.style}>
                  <div className="text-xs font-bold tnum">{t?.percentual != null ? pctBR(t.percentual) : t?.faturado > 0 ? "?" : "–"}</div>
                  <div className="text-[10px] tnum opacity-80">{t && t.faturado > 0 ? brl(t.tarifa) : ""}</div>
                </div>
              );
            }),
          ])}
        </div>
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-[11px] text-neutro-600">
        {FAIXAS.map(([t, c]) => <span key={t} className="inline-flex items-center gap-1.5"><span className={`h-3 w-4 rounded ${c}`} />{t}</span>)}
        {mesProvisorio && meses.includes(mesProvisorio) && <span className="text-neutro-500">* mês corrente, provisório</span>}
      </div>
    </div>
  );
}
