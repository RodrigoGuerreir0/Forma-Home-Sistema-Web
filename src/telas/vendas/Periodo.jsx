import { DateField } from "@/components/DateField";
import { hojeISO } from "@/lib/format";

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export function presets() {
  const h = new Date(hojeISO() + "T12:00:00");
  const ini = (a, m) => iso(new Date(a, m, 1));
  const fim = (a, m) => iso(new Date(a, m + 1, 0));
  const y = h.getFullYear(), m = h.getMonth();
  const d30 = new Date(h); d30.setDate(d30.getDate() - 29);
  return [
    ["mes", "Este mês", ini(y, m), iso(h)],
    ["anterior", "Mês passado", ini(y, m - 1), fim(y, m - 1)],
    ["30", "Últimos 30 dias", iso(d30), iso(h)],
    ["ano", "Este ano", ini(y, 0), iso(h)],
  ];
}

export function Periodo({ valor, onChange }) {
  const ps = presets();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex max-w-full gap-1 overflow-x-auto rounded-md border bg-card p-1">
        {ps.map(([k, t, i, f]) => {
          const ativo = valor.inicio === i && valor.fim === f;
          return (
            <button key={k} onClick={() => onChange({ inicio: i, fim: f })} data-testid={`periodo-${k}`}
              className={`px-3 py-1.5 text-sm rounded whitespace-nowrap ${ativo ? "bg-brand-600 text-white" : "text-neutro-600 hover:bg-neutro-100"}`}>{t}</button>
          );
        })}
      </div>
      <div className="flex items-center gap-1.5">
        <div className="w-40"><DateField value={valor.inicio} onChange={(v) => onChange({ ...valor, inicio: v })} clearable={false} /></div>
        <span className="text-neutro-400 text-sm">a</span>
        <div className="w-40"><DateField value={valor.fim} onChange={(v) => onChange({ ...valor, fim: v })} clearable={false} /></div>
      </div>
    </div>
  );
}

export const periodoInicial = () => { const [, , i, f] = presets()[0]; return { inicio: i, fim: f }; };

// lembra o período escolhido ao trocar de aba
let ultimo = null;
export const lembrar = (p) => { ultimo = p; };
export const periodoSalvo = () => ultimo || periodoInicial();
