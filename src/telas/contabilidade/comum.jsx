import { useState } from "react";
import { ChevronLeft, ChevronRight, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/DateField";
import { hojeISO } from "@/lib/format";

export const fmt = (v) => new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(v) || 0);
export const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const nomeMes = (m) => `${MESES[Number(m.slice(5, 7)) - 1]}/${m.slice(2, 4)}`;

let memo = null;
export function usePeriodoContabil() {
  const [p, setP] = useState(memo || { inicio: `${hojeISO().slice(0, 4)}-01-01`, fim: hojeISO() });
  return [p, (v) => { memo = v; setP(v); }];
}

/** Seletor de período: ano inteiro com setas, ou datas livres. */
export function PeriodoContabil({ valor, onChange }) {
  const ano = Number(valor.fim.slice(0, 4));
  const anoAtual = Number(hojeISO().slice(0, 4));
  const doAno = (a) => ({ inicio: `${a}-01-01`, fim: a === anoAtual ? hojeISO() : `${a}-12-31` });
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-1 rounded-md border bg-card p-1">
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onChange(doAno(ano - 1))} aria-label="Ano anterior"><ChevronLeft className="h-4 w-4" /></Button>
        <span className="w-14 text-center text-sm font-semibold tnum">{ano}</span>
        <Button variant="ghost" size="icon" className="h-8 w-8" disabled={ano >= anoAtual} onClick={() => onChange(doAno(ano + 1))} aria-label="Próximo ano"><ChevronRight className="h-4 w-4" /></Button>
      </div>
      <div className="flex items-center gap-2">
        <div className="w-[9.5rem] sm:w-40"><DateField value={valor.inicio} onChange={(v) => v && onChange({ ...valor, inicio: v })} clearable={false} /></div>
        <span className="text-sm text-neutro-400">a</span>
        <div className="w-[9.5rem] sm:w-40"><DateField value={valor.fim} onChange={(v) => v && onChange({ ...valor, fim: v })} clearable={false} /></div>
      </div>
    </div>
  );
}

export const BotaoExcel = ({ p }) => (
  <Button asChild variant="outline" title="DRE, balancete e apuração do Simples em Excel">
    <a href={`/api/contabil/exportar.xlsx?inicio=${p.inicio}&fim=${p.fim}`}><FileSpreadsheet className="h-4 w-4 text-brand-700" />Exportar (Excel)</a>
  </Button>
);
