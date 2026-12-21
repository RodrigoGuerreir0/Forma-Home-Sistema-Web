import { useMemo } from "react";
import { entrada } from "@/lib/movimento";
import { diaDe, minutoDoDia, minutos, hora } from "./impressoras-util";

const DIA = 1440;
const COR = { concluida: "bg-brand-500", imprimindo: "bg-brand-300", falhou: "bg-red-500", cancelada: "bg-red-400" };
const NOME = { concluida: "Concluída", imprimindo: "Imprimindo", falhou: "Falhou", cancelada: "Cancelada" };

/** Trechos do dia (em minutos desde 0h) de cada impressão, cortados em hoje e no "agora". */
function trechos(trilha, hoje, agoraMin) {
  return (trilha || []).map((x) => {
    const ini = diaDe(x.inicio) < hoje ? 0 : minutoDoDia(x.inicio);
    const fim = x.fim ? (diaDe(x.fim) > hoje ? DIA : minutoDoDia(x.fim)) : x.status === "imprimindo" ? agoraMin : ini + 1;
    return { ...x, ini: Math.max(0, Math.min(ini, DIA)), fim: Math.max(ini + 1, Math.min(fim, DIA)) };
  });
}

/** Minutos ocupados (união dos trechos) até o agora. */
function ocupados(ts, agoraMin) {
  const ord = ts.map((t) => [t.ini, Math.min(t.fim, agoraMin)]).filter(([a, b]) => b > a).sort((a, b) => a[0] - b[0]);
  let total = 0;
  let fimAtual = -1;
  for (const [a, b] of ord) {
    if (a > fimAtual) { total += b - a; fimAtual = b; }
    else if (b > fimAtual) { total += b - fimAtual; fimAtual = b; }
  }
  return total;
}

/** 18 trilhas de 0h a 24h: impressões, falhas e o tempo parado de cada impressora hoje. */
export function LinhaDoTempo({ impressoras, hoje, agora }) {
  const ehHoje = diaDe(new Date(agora).toISOString()) === hoje;
  const agoraMin = ehHoje ? minutoDoDia(new Date(agora).toISOString()) : DIA;
  const linhas = useMemo(() => impressoras.map((i) => {
    const ts = trechos(i.trilha, hoje, agoraMin);
    const ocup = ocupados(ts, agoraMin);
    return { i, ts, parada: Math.max(0, agoraMin - ocup), falhas: ts.filter((t) => t.status === "falhou" || t.status === "cancelada").length };
  }), [impressoras, hoje, agoraMin]);
  const pct = (m) => `${(m / DIA) * 100}%`;

  return (
    <div className="space-y-1.5" data-testid="linha-do-tempo">
      {/* régua de horas */}
      <div className="grid grid-cols-[76px_minmax(0,1fr)] sm:grid-cols-[110px_minmax(0,1fr)_128px] gap-2 text-[10px] text-neutro-400 tnum">
        <span />
        <div className="relative h-4">
          {[0, 6, 12, 18, 24].map((h) => (
            <span key={h} className={`absolute top-0 ${h === 24 ? "-translate-x-full" : h ? "-translate-x-1/2" : ""}`} style={{ left: pct(h * 60) }}>{h}h</span>
          ))}
        </div>
        <span className="hidden sm:block text-right">parada hoje</span>
      </div>
      {linhas.map(({ i, ts, parada, falhas }, n) => {
        const e = entrada(n, { passo: 25, de: "left-3" });
        return (
          <div key={i.id} className={`grid grid-cols-[76px_minmax(0,1fr)] sm:grid-cols-[110px_minmax(0,1fr)_128px] gap-x-2 items-center ${e.className}`} style={e.style}
            data-testid="trilha" data-id={i.id}>
            <span className="text-xs font-medium text-neutro-700 truncate" title={i.nome}>{i.nome}</span>
            <div className="relative h-5 rounded-md bg-neutro-100 overflow-hidden">
              {/* marcas de 6 em 6 horas */}
              {[6, 12, 18].map((h) => <span key={h} aria-hidden className="absolute inset-y-0 w-px bg-white" style={{ left: pct(h * 60) }} />)}
              {/* futuro (depois de agora) mais claro */}
              {ehHoje && <span aria-hidden className="absolute inset-y-0 right-0 bg-white/60" style={{ left: pct(agoraMin) }} />}
              {ts.map((t, k) => (
                <span key={k} className={`absolute inset-y-0.5 rounded-sm ${COR[t.status] || "bg-neutro-400"} ${t.status === "imprimindo" ? "animate-pulse" : ""}`}
                  style={{ left: pct(t.ini), width: `max(3px, ${((t.fim - t.ini) / DIA) * 100}%)` }}
                  title={`${NOME[t.status] || t.status}: ${t.titulo} · ${hora(t.inicio)}${t.fim ? `–${hora(t.fim)}` : ""}`} data-status={t.status} />
              ))}
              {ehHoje && <span aria-hidden className="absolute inset-y-0 w-0.5 bg-neutro-900/70" style={{ left: pct(agoraMin) }} />}
            </div>
            <span className="col-start-2 sm:col-start-auto text-[11px] text-neutro-500 tnum sm:text-right">
              <span className={parada >= 240 ? "text-amber-700 font-medium" : ""}>{minutos(parada) || "0 min"}</span>
              {falhas > 0 && <span className="text-red-600 font-medium"> · {falhas} falha(s)</span>}
            </span>
          </div>
        );
      })}
      <div className="flex flex-wrap gap-x-3 gap-y-1 pt-2 text-[11px] text-neutro-500">
        <span className="inline-flex items-center gap-1"><span className="h-2 w-3 rounded-sm bg-brand-500" />concluída</span>
        <span className="inline-flex items-center gap-1"><span className="h-2 w-3 rounded-sm bg-brand-300" />imprimindo</span>
        <span className="inline-flex items-center gap-1"><span className="h-2 w-3 rounded-sm bg-red-500" />falha</span>
        <span className="inline-flex items-center gap-1"><span className="h-2 w-3 rounded-sm bg-neutro-100 border" />parada</span>
      </div>
    </div>
  );
}
