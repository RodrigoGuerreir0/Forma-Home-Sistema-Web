import { useEffect, useRef } from "react";
import { X, Inbox, WifiOff, Check } from "lucide-react";
import { entrada } from "@/lib/movimento";
import { num } from "./comum";
import { AnelVivo, Regressiva } from "./CardImpressora";
import { situacaoDe, useRelogio, TZ } from "./impressoras-util";

const TILE = {
  imprimindo: "border-brand-500/70 bg-brand-900/40",
  pausada: "border-amber-400/70 bg-amber-900/30",
  falha: "border-red-500 bg-red-900/40",
  ociosa: "border-white/10 bg-white/5",
  offline: "border-white/5 bg-white/[0.02] opacity-50",
  sem_sinal: "border-white/5 bg-white/[0.02] opacity-50",
};
const ROTULO = { imprimindo: "text-brand-200", pausada: "text-amber-300", falha: "text-red-300", ociosa: "text-white/60", offline: "text-white/40", sem_sinal: "text-white/40" };

function Relogio() {
  const agora = useRelogio(1000);
  return <span className="tnum">{new Date(agora).toLocaleTimeString("pt-BR", { timeZone: TZ })}</span>;
}

/** Tela cheia para a TV da fábrica: letras grandes, só a grade das impressoras e a fila para confirmar. Esc sai. */
export function ModoTV({ painel, grupos, agora, onSair }) {
  const t = painel.totais;
  const cheia = useRef(false);

  useEffect(() => {
    const tecla = (e) => { if (e.key === "Escape") onSair(); };
    const mudou = () => {
      if (document.fullscreenElement) cheia.current = true;
      else if (cheia.current) onSair(); // saiu da tela cheia (Esc do navegador): sai do modo TV também
    };
    window.addEventListener("keydown", tecla);
    document.addEventListener("fullscreenchange", mudou);
    if (document.fullscreenElement) cheia.current = true;
    return () => {
      window.removeEventListener("keydown", tecla);
      document.removeEventListener("fullscreenchange", mudou);
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    };
  }, [onSair]);

  return (
    <div className="fixed inset-0 z-[80] overflow-y-auto bg-lateral text-white animate-in fade-in zoom-in-95 duration-300" data-testid="modo-tv" role="dialog" aria-label="Modo TV">
      <div className="mx-auto flex min-h-full max-w-[1920px] flex-col gap-4 p-4 sm:p-6">
        <header className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Produção</h1>
          <span className="text-2xl sm:text-3xl font-semibold text-white/70"><Relogio /></span>
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-lg sm:text-xl">
            <span><b className="tnum text-brand-200">{num(t.imprimindo)}</b> <span className="text-white/60">imprimindo</span></span>
            <span><b className="tnum text-green-300">{num(t.concluidas_hoje)}</b> <span className="text-white/60">concluídas hoje</span></span>
            <span><b className={`tnum ${t.falhas_hoje ? "text-red-300" : "text-white/80"}`}>{num(t.falhas_hoje)}</b> <span className="text-white/60">falhas</span></span>
            <span><b className="tnum text-white">{num(t.vasos_hoje)}</b> <span className="text-white/60">vasos</span></span>
          </div>
          <button type="button" onClick={onSair} className="ml-auto inline-flex items-center gap-2 rounded-xl border border-white/20 px-3 py-2 text-sm text-white/80 hover:bg-white/10"
            data-testid="sair-tv"><X className="h-4 w-4" />Sair (Esc)</button>
        </header>

        <div className="grid flex-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="grid content-start gap-3 grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6" data-testid="tv-grade">
            {painel.impressoras.map((i, n) => {
              const s = situacaoDe(i, agora);
              const comAnel = s.chave === "imprimindo" || s.chave === "pausada" || s.chave === "falha";
              const e = entrada(n, { passo: 30, de: "bottom-4" });
              return (
                <div key={i.id} className={`flex flex-col items-center gap-2 rounded-2xl border-2 p-3 text-center ${TILE[s.chave]} ${e.className}`} style={e.style} data-estado={s.chave}>
                  <span className="w-full truncate text-lg font-bold">{i.nome}</span>
                  {comAnel ? <AnelVivo i={i} chave={s.chave} tamanho="h-24 w-24" espessura={3} texto="text-xl" escuro /> : (
                    <span className="grid h-24 w-24 place-items-center rounded-full border-[3px] border-white/10">
                      {s.chave === "ociosa" ? <Check className="h-8 w-8 text-white/40" /> : <WifiOff className="h-8 w-8 text-white/30" />}
                    </span>
                  )}
                  <span className={`text-base font-semibold ${ROTULO[s.chave]}`}>{s.rotulo}</span>
                  {s.chave === "imprimindo" && <Regressiva i={i} prefixo="" className="text-3xl font-bold text-white" />}
                  {(s.chave === "imprimindo" || s.chave === "falha" || s.chave === "pausada") && (
                    <span className="w-full truncate text-sm text-white/60" title={i.trabalho_atual || ""}>{i.trabalho_atual || ""}</span>
                  )}
                </div>
              );
            })}
          </div>

          <aside className="rounded-2xl border border-white/10 bg-white/5 p-4" data-testid="tv-fila">
            <h2 className="mb-3 flex items-center gap-2 text-xl font-bold">
              <Inbox className="h-5 w-5 text-amber-300" />Para confirmar <span className="tnum text-amber-300">{num(t.pendentes)}</span>
            </h2>
            {!grupos.length ? <p className="text-lg text-white/50">Tudo confirmado.</p> : (
              <ul className="space-y-2">
                {grupos.slice(0, 12).map((g) => (
                  <li key={g.chave} className="flex items-center gap-2 rounded-xl bg-white/5 px-3 py-2">
                    <span className="flex-1 min-w-0 truncate text-base">{g.titulo}</span>
                    {g.imps.length > 1 && <span className="rounded-full bg-amber-400/20 px-2 text-sm font-bold text-amber-200 tnum">×{g.imps.length}</span>}
                  </li>
                ))}
                {grupos.length > 12 && <li className="text-sm text-white/50">e mais {grupos.length - 12}</li>}
              </ul>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
