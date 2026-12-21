import { useMemo } from "react";
import { X } from "lucide-react";
import { brlCurto } from "@/components/graficos";
import { Skeleton } from "@/components/ui/skeleton";
import { brl, dataBR, hojeISO } from "@/lib/format";
import { MOLA } from "@/lib/movimento";

const DIAS = 30;
const SEMANA = ["D", "S", "T", "Q", "Q", "S", "S"];
const maisDias = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const fimDaRegua = () => maisDias(hojeISO(), DIAS - 1);

/**
 * Régua de vencimentos dos próximos 30 dias: uma barra por dia (altura = valor), com as vencidas juntas à esquerda.
 * contas: contas em aberto até o fim da régua. sel: "vencidas" | "AAAA-MM-DD" | null. Clicar filtra; clicar de novo limpa.
 */
export function ReguaVencimentos({ contas, sel, onSel }) {
  const hoje = hojeISO();
  const colunas = useMemo(() => {
    if (!contas) return null;
    const venc = { chave: "vencidas", qtd: 0, valor: 0 };
    const dias = Array.from({ length: DIAS }, (_, i) => ({ chave: maisDias(hoje, i), qtd: 0, valor: 0 }));
    const porDia = Object.fromEntries(dias.map((d) => [d.chave, d]));
    for (const c of contas) {
      if (c.status === "paga") continue;
      const alvo = c.vencimento < hoje ? venc : porDia[c.vencimento];
      if (!alvo) continue;
      alvo.qtd++;
      alvo.valor += c.valor || 0;
    }
    return { venc, dias };
  }, [contas, hoje]);

  if (!colunas) return <Skeleton className="h-[118px] w-full rounded-2xl" />;
  const { venc, dias } = colunas;
  const max = Math.max(1, venc.valor, ...dias.map((d) => d.valor));
  const total7 = dias.slice(0, 7).reduce((s, d) => s + d.valor, 0);
  const total30 = dias.reduce((s, d) => s + d.valor, 0);
  const altura = (v) => (v > 0 ? Math.max(8, (v / max) * 100) : 0);
  const escolher = (chave) => onSel(sel === chave ? null : chave);

  return (
    <div className="rounded-2xl border bg-card p-3 sm:p-4" data-testid="contas-regua">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 mb-2">
        <h3 className="text-sm font-semibold text-neutro-900">Próximos 30 dias</h3>
        <div className="flex items-center gap-3 text-xs text-neutro-500">
          <span>7 dias <b className="tnum text-neutro-800">{brl(total7)}</b></span>
          <span>30 dias <b className="tnum text-neutro-800">{brl(total30)}</b></span>
          {sel && (
            <button type="button" onClick={() => onSel(null)} className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 font-medium text-brand-800 ring-1 ring-brand-200 hover:bg-brand-100 animate-in zoom-in-95" data-testid="regua-limpar">
              {sel === "vencidas" ? "Vencidas" : dataBR(sel)}<X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>
      <div className="flex items-end gap-[3px] h-[72px]" role="group" aria-label="Vencimentos por dia">
        {/* vencidas */}
        <Barra rotulo="Vencidas" titulo={`Vencidas · ${venc.qtd} conta(s) · ${brl(venc.valor)}`} altura={altura(venc.valor)} ativa={sel === "vencidas"} apagada={sel && sel !== "vencidas"}
          cor="bg-red-500" vazia={!venc.qtd} onClick={() => venc.qtd && escolher("vencidas")} testid="regua-vencidas" largura="w-7 sm:w-9 shrink-0" i={0} />
        <span className="w-px self-stretch bg-neutro-200 mx-0.5" aria-hidden />
        {dias.map((d, i) => (
          <Barra key={d.chave} titulo={`${dataBR(d.chave)} · ${d.qtd ? `${d.qtd} conta(s) · ${brl(d.valor)}` : "nada vence"}`} altura={altura(d.valor)}
            ativa={sel === d.chave} apagada={sel && sel !== d.chave} cor={i === 0 ? "bg-amber-500" : "bg-brand-500"} vazia={!d.qtd}
            onClick={() => d.qtd && escolher(d.chave)} testid={`regua-dia-${d.chave}`} largura="flex-1 min-w-0" i={i + 1} />
        ))}
      </div>
      {/* eixo */}
      <div className="flex gap-[3px] mt-1 text-[10px] text-neutro-400 tnum">
        <span className="w-7 sm:w-9 shrink-0 text-center text-red-600 font-semibold">{venc.qtd ? brlCurto(venc.valor) : "—"}</span>
        <span className="w-px mx-0.5" aria-hidden />
        {dias.map((d, i) => {
          const dt = new Date(`${d.chave}T12:00:00Z`);
          const fds = dt.getUTCDay() === 0 || dt.getUTCDay() === 6;
          const mostra = i === 0 || dt.getUTCDate() === 1 || i % 5 === 0;
          return (
            <span key={d.chave} className={`flex-1 min-w-0 text-center leading-tight ${i === 0 ? "text-amber-700 font-semibold" : fds ? "text-neutro-300" : ""}`}>
              {i === 0 ? "hoje" : mostra ? d.chave.slice(8) : <span className="hidden sm:inline">{SEMANA[dt.getUTCDay()]}</span>}
            </span>
          );
        })}
      </div>
    </div>
  );
}

function Barra({ titulo, altura, ativa, apagada, cor, vazia, onClick, testid, largura, i }) {
  return (
    <button type="button" onClick={onClick} title={titulo} aria-label={titulo} aria-pressed={ativa} disabled={vazia} data-testid={testid}
      className={`group relative h-full ${largura} flex items-end rounded-md transition-colors ${vazia ? "cursor-default" : "hover:bg-neutro-100"} ${ativa ? "bg-brand-50 ring-2 ring-brand-500/50" : ""}`}>
      <span className={`block w-full rounded-[4px] transition-all duration-500 ${vazia ? "bg-neutro-100" : cor} ${apagada ? "opacity-30" : ""} ${!vazia && !ativa ? "group-hover:brightness-110" : ""}`}
        style={{ height: vazia ? 3 : `${altura}%`, transitionTimingFunction: MOLA, transitionDelay: `${Math.min(i, 30) * 12}ms` }} />
    </button>
  );
}
