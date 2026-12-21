import { useEffect } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DateField } from "@/components/DateField";
import { hojeISO } from "@/lib/format";
import { MOLA } from "@/lib/movimento";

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

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const ultimoDia = (a, m0) => new Date(a, m0 + 1, 0).getDate();
const partes = (s) => s.split("-").map(Number);
const ehIso = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || "");

/**
 * Anda o período para trás (-1) ou para frente (+1).
 * Começando no dia 1: anda o mesmo número de meses (mês inteiro continua inteiro). Senão: anda o mesmo número de dias.
 */
export function andarPeriodo({ inicio, fim }, dir) {
  if (!ehIso(inicio) || !ehIso(fim)) return { inicio, fim };
  const [ai, mi, di] = partes(inicio);
  const [af, mf, df] = partes(fim);
  if (di === 1) {
    const meses = Math.max(1, (af - ai) * 12 + (mf - mi) + 1) * dir;
    const ini = new Date(ai, mi - 1 + meses, 1, 12);
    const base = new Date(af, mf - 1 + meses, 1, 12);
    const ult = ultimoDia(base.getFullYear(), base.getMonth());
    // "Este mês" (até hoje) andando para trás vira o mês inteiro
    const inteiro = df === ultimoDia(af, mf - 1) || (dir < 0 && fim === hojeISO() && ai === af && mi === mf);
    base.setDate(inteiro ? ult : Math.min(df, ult));
    return { inicio: iso(ini), fim: iso(base) };
  }
  const dias = Math.round((new Date(fim + "T12:00:00") - new Date(inicio + "T12:00:00")) / 86400000) + 1;
  const i = new Date(inicio + "T12:00:00"); i.setDate(i.getDate() + dias * dir);
  const f = new Date(fim + "T12:00:00"); f.setDate(f.getDate() + dias * dir);
  return { inicio: iso(i), fim: iso(f) };
}

/** Nome curto do período: "dezembro de 2026", "2026", "01/12 a 21/12/2026". */
export function nomePeriodo({ inicio, fim }) {
  if (!ehIso(inicio) || !ehIso(fim)) return "";
  const [ai, mi, di] = partes(inicio);
  const [af, mf, df] = partes(fim);
  if (di === 1 && ai === af && mi === mf && df === ultimoDia(af, mf - 1)) return `${MESES[mi - 1]} de ${ai}`;
  if (di === 1 && mi === 1 && mf === 12 && df === 31 && ai === af) return String(ai);
  const br = (a, m, d) => `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}`;
  return ai === af ? `${br(ai, mi, di)} a ${br(af, mf, df)}/${af}` : `${br(ai, mi, di)}/${ai} a ${br(af, mf, df)}/${af}`;
}

/**
 * Régua de período: atalhos com a pílula deslizando, setas ‹ › para andar e as datas.
 * Teclas [ e ] também andam (fora de campos de texto). `fixo` deixa a régua grudada no topo ao rolar.
 */
export function Periodo({ valor, onChange, fixo = false, children }) {
  const ps = presets();
  const idx = ps.findIndex(([, , i, f]) => valor.inicio === i && valor.fim === f);
  const n = ps.length;

  useEffect(() => {
    const tecla = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const alvo = e.target;
      if (alvo?.closest?.("input, textarea, select, [contenteditable=true], [role=dialog]")) return;
      if (e.key === "[") onChange(andarPeriodo(valor, -1));
      if (e.key === "]") onChange(andarPeriodo(valor, 1));
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [valor, onChange]);

  const seta = "grid h-9 w-9 shrink-0 place-items-center rounded-xl border bg-card text-neutro-600 transition-colors hover:bg-neutro-100 hover:text-neutro-900 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400";
  return (
    <div data-testid="regua-periodo"
      className={`${fixo ? "sticky top-14 md:top-0 z-20 -mx-1 px-1 py-2 bg-[#F5F4F0]/90 backdrop-blur" : ""} flex flex-wrap items-center gap-2`}>
      <div className="max-w-full overflow-x-auto rounded-xl [scrollbar-width:none]">
      <div role="radiogroup" aria-label="Atalhos de período"
        className="relative grid w-max rounded-xl bg-neutro-100 p-1" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {idx >= 0 && (
          <span aria-hidden className="absolute top-1 bottom-1 left-1 rounded-lg bg-white shadow-sm transition-all duration-300"
            style={{ width: `calc((100% - 0.5rem) / ${n})`, transform: `translateX(${idx * 100}%)`, transitionTimingFunction: MOLA }} />
        )}
        {ps.map(([k, t, i, f], j) => (
          <button key={k} type="button" role="radio" aria-checked={j === idx} onClick={() => onChange({ inicio: i, fim: f })} data-testid={`periodo-${k}`}
            className={`relative z-10 h-8 whitespace-nowrap rounded-lg px-3 text-sm font-semibold transition-colors duration-300 ${j === idx ? "text-neutro-900" : "text-neutro-500 hover:text-neutro-800"}`}>{t}</button>
        ))}
      </div>
      </div>
      <div className="flex w-full min-w-0 items-center gap-1.5 sm:w-auto">
        <button type="button" className={seta} onClick={() => onChange(andarPeriodo(valor, -1))} title="Período anterior ( [ )" aria-label="Período anterior" data-testid="periodo-voltar">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="min-w-0 flex-1 sm:w-40 sm:flex-none"><DateField value={valor.inicio} onChange={(v) => onChange({ ...valor, inicio: v })} clearable={false} testid="periodo-inicio" /></div>
        <span className="text-neutro-400 text-sm">a</span>
        <div className="min-w-0 flex-1 sm:w-40 sm:flex-none"><DateField value={valor.fim} onChange={(v) => onChange({ ...valor, fim: v })} clearable={false} testid="periodo-fim" /></div>
        <button type="button" className={seta} onClick={() => onChange(andarPeriodo(valor, 1))} title="Próximo período ( ] )" aria-label="Próximo período" data-testid="periodo-avancar">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
      {idx < 0 && <span key={valor.inicio + valor.fim} className="text-sm font-semibold inline-block text-neutro-700 first-letter:uppercase animate-in fade-in duration-300" data-testid="periodo-nome">{nomePeriodo(valor)}</span>}
      {children && <div className="flex items-center gap-2 sm:ml-auto">{children}</div>}
    </div>
  );
}

export const periodoInicial = () => { const [, , i, f] = presets()[0]; return { inicio: i, fim: f }; };

// lembra o período escolhido ao trocar de aba (e no F5, pela sessão do navegador)
const CHAVE = "fh.vendas.periodo";
let ultimo = null;
export const lembrar = (p) => {
  ultimo = p;
  try { sessionStorage.setItem(CHAVE, JSON.stringify(p)); } catch { /* sem sessionStorage */ }
};
export const periodoSalvo = () => {
  if (ultimo) return ultimo;
  try {
    const p = JSON.parse(sessionStorage.getItem(CHAVE) || "null");
    if (p && ehIso(p.inicio) && ehIso(p.fim)) return p;
  } catch { /* ignora */ }
  return periodoInicial();
};
