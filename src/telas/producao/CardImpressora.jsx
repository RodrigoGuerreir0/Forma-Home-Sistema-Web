import { WifiOff, AlertTriangle, Pause, Check } from "lucide-react";
import { Anel } from "@/components/Anel";
import { num } from "./comum";
import { situacaoDe, fimPrevisto, useRelogio, regressiva, haQuanto, minutos } from "./impressoras-util";

export const ESTILO_CARD = {
  imprimindo: "border-brand-300 bg-brand-50/60",
  pausada: "border-amber-300 bg-amber-50",
  falha: "border-red-300 bg-red-50",
  ociosa: "",
  offline: "bg-neutro-50",
  sem_sinal: "bg-neutro-50",
};
export const ESTILO_ROTULO = {
  imprimindo: "text-brand-800", pausada: "text-amber-800", falha: "text-red-700", ociosa: "text-neutro-600", offline: "text-neutro-400", sem_sinal: "text-neutro-400",
};
export const PONTO = {
  imprimindo: "bg-brand-600", pausada: "bg-amber-500", falha: "bg-red-600", ociosa: "bg-neutro-400", offline: "bg-neutro-300", sem_sinal: "bg-neutro-300",
};
const COR_ANEL = { imprimindo: "stroke-brand-600", pausada: "stroke-amber-500", falha: "stroke-red-500" };
const FUNDO_ANEL = { imprimindo: "stroke-brand-100", pausada: "stroke-amber-100", falha: "stroke-red-100" };

/** Progresso estimado agora: parte do que a impressora informou e anda junto com o tempo até o fim previsto. */
export function progressoAgora(i, agora) {
  const p = i.progresso ?? 0;
  const fim = fimPrevisto(i);
  if (fim == null || !i.estado_em) return p;
  const total = fim - Date.parse(i.estado_em);
  if (total <= 0) return p;
  const andou = Math.min(1, Math.max(0, (agora - Date.parse(i.estado_em)) / total));
  return Math.min(100, p + (100 - p) * andou);
}

/** Anel + contagem regressiva que anda a cada segundo (só este pedaço re-renderiza). */
export function AnelVivo({ i, chave, tamanho = "h-16 w-16", espessura = 3.5, texto = "text-sm", escuro = false }) {
  const agora = useRelogio(1000);
  const p = chave === "imprimindo" ? progressoAgora(i, agora) : chave === "falha" ? 100 : i.progresso ?? 0;
  const fundo = escuro ? "stroke-white/10" : FUNDO_ANEL[chave] || "stroke-neutro-100";
  return (
    <span className={chave === "falha" ? "animate-pulse" : ""}>
      <Anel partes={[{ valor: p, cor: COR_ANEL[chave] || "stroke-neutro-300" }]} total={100} tamanho={tamanho} espessura={espessura} fundo={fundo}
        rotulo={`${Math.floor(p)}% concluído`}>
        {chave === "falha" ? <AlertTriangle className={`h-5 w-5 ${escuro ? "text-red-400" : "text-red-600"}`} />
          : chave === "pausada" ? <Pause className={`h-5 w-5 ${escuro ? "text-amber-300" : "text-amber-600"}`} />
          : <span className={`font-bold tnum ${texto} ${escuro ? "text-white" : "text-neutro-900"}`}>{Math.floor(p)}%</span>}
      </Anel>
    </span>
  );
}

/** "faltam 12:05" contando a cada segundo; passou do previsto = "terminando". */
export function Regressiva({ i, className = "", prefixo = "faltam " }) {
  const agora = useRelogio(1000);
  const fim = fimPrevisto(i);
  if (fim == null) return null;
  if (fim - agora <= 0) return <span className={className} data-testid="regressiva">terminando...</span>;
  return <span className={`tnum ${className}`} data-testid="regressiva" title={`previsto para ${new Date(fim).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`}>{prefixo}{regressiva(fim, agora)}</span>;
}

export function CardImpressora({ i, agora, estilo }) {
  const s = situacaoDe(i, agora);
  const h = i.hoje;
  const comAnel = s.chave === "imprimindo" || s.chave === "pausada" || s.chave === "falha";
  return (
    <div className={`rounded-xl border p-3 min-w-0 flex flex-col gap-2 transition-colors duration-500 ${ESTILO_CARD[s.chave]} ${estilo?.className || ""}`}
      style={estilo?.style} data-testid="card-impressora" data-estado={s.chave}>
      <div className="flex items-center justify-between gap-2 min-w-0">
        <span className={`text-sm font-semibold truncate ${s.apagada ? "text-neutro-500" : "text-neutro-900"}`} title={i.nome}>{i.nome}</span>
        {s.chave === "offline" || s.chave === "sem_sinal" ? <WifiOff className="h-3.5 w-3.5 text-neutro-300 shrink-0" /> : null}
      </div>
      <div className="flex items-center gap-2.5 min-h-[64px]">
        {comAnel ? <AnelVivo i={i} chave={s.chave} /> : (
          <span className={`grid h-16 w-16 shrink-0 place-items-center rounded-full border-[3.5px] ${s.apagada ? "border-neutro-200" : "border-neutro-200 bg-white"}`}>
            {s.chave === "ociosa" ? <Check className="h-5 w-5 text-neutro-400" /> : <WifiOff className="h-5 w-5 text-neutro-300" />}
          </span>
        )}
        <div className="min-w-0 flex-1 text-xs leading-snug">
          <div className={`flex items-center gap-1.5 font-medium ${ESTILO_ROTULO[s.chave]}`}>
            <span className={`h-2 w-2 rounded-full shrink-0 ${PONTO[s.chave]} ${s.chave === "imprimindo" ? "animate-pulse" : ""}`} />
            {s.rotulo}
          </div>
          {s.chave === "imprimindo" ? (
            <>
              <Regressiva i={i} className="block text-base font-bold text-brand-900" prefixo="" />
              <div className="truncate text-neutro-600" title={i.trabalho_atual || ""}>{i.trabalho_atual || "—"}</div>
            </>
          ) : s.chave === "falha" || s.chave === "pausada" ? (
            <div className={`line-clamp-2 ${s.chave === "falha" ? "text-red-700" : "text-amber-800"}`}>
              {i.trabalho_atual || (s.chave === "falha" ? "Erro na impressora" : "Impressão pausada")}
              {i.progresso != null ? ` · parou em ${i.progresso}%` : ""}
            </div>
          ) : s.chave === "sem_sinal" && i.estado_em ? (
            <div className="text-neutro-400">último sinal {haQuanto(i.estado_em, agora)}</div>
          ) : i.ultima ? (
            <div className="text-neutro-500 line-clamp-2" title={i.ultima.titulo}>Última: {i.ultima.titulo}</div>
          ) : null}
        </div>
      </div>
      {s.chave === "imprimindo" && i.restante_min != null && <span className="sr-only">faltam {minutos(i.restante_min)}</span>}
      <div className="grid grid-cols-3 gap-1 border-t pt-2 text-center tnum">
        <div><div className={`text-sm font-semibold ${s.apagada ? "text-neutro-500" : "text-neutro-900"}`}>{h.concluidas + h.falhas}{h.falhas ? <span className="text-red-600 text-xs font-medium"> ·{h.falhas}✕</span> : null}</div><div className="text-[10px] text-neutro-500" title="impressões">impr.</div></div>
        <div><div className={`text-sm font-semibold ${s.apagada ? "text-neutro-500" : "text-neutro-900"}`}>{num(h.vasos)}</div><div className="text-[10px] text-neutro-500">vasos</div></div>
        <div><div className={`text-sm font-semibold ${s.apagada ? "text-neutro-500" : "text-neutro-900"}`}>{num(h.gramas)}</div><div className="text-[10px] text-neutro-500">gramas</div></div>
      </div>
    </div>
  );
}
