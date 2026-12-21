"use client";
import { useEffect, useState } from "react";
import { RefreshCw, Loader2 } from "lucide-react";
import { Anel } from "@/components/Anel";

const JANELA = 60 * 60; // a SEFAZ pede 1 hora entre consultas sem nota nova

const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Segundos que faltam até `iso` (0 se já passou). Atualiza a cada segundo enquanto falta. */
function useRestante(iso) {
  const calc = () => (iso ? Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 1000)) : 0);
  const [s, setS] = useState(calc);
  useEffect(() => {
    setS(calc());
    if (!iso) return;
    const t = setInterval(() => {
      const n = calc();
      setS(n);
      if (n <= 0) clearInterval(t);
    }, 1000);
    return () => clearInterval(t);
  }, [iso]); // eslint-disable-line react-hooks/exhaustive-deps
  return s;
}

/**
 * Botão "Buscar notas novas" com o relógio da SEFAZ: um anel que esvazia até a SEFAZ liberar nova consulta de NF-e.
 * Continua clicável enquanto espera (a NFS-e não tem esse limite).
 */
export function BotaoBuscar({ proxima, buscando, onBuscar }) {
  const restante = useRestante(proxima);
  const esperando = restante > 0 && !buscando;
  const hora = proxima ? new Date(proxima).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "";
  return (
    <button type="button" onClick={onBuscar} disabled={buscando} data-testid="fiscal-buscar"
      className="inline-flex items-center gap-2 min-h-9 rounded-lg bg-primary pl-1.5 pr-4 py-1 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:opacity-60"
      title={esperando ? `A SEFAZ só libera nova consulta de NF-e às ${hora}. A busca de NFS-e funciona a qualquer hora.` : "Consulta a SEFAZ e o Ambiente Nacional da NFS-e"}>
      <Anel key={esperando ? "espera" : "livre"} partes={[{ valor: esperando ? restante : buscando ? JANELA * 0.25 : JANELA, cor: "stroke-white" }]} total={JANELA}
        tamanho="h-7 w-7" espessura={3} fundo="stroke-white/25" rotulo={esperando ? `NF-e liberada em ${mmss(restante)}` : undefined}>
        {buscando ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
          : <RefreshCw className={`h-3.5 w-3.5 ${esperando ? "opacity-70" : "animate-in spin-in-12 zoom-in-50 duration-500"}`} />}
      </Anel>
      <span className="flex flex-col items-start leading-tight">
        <span>{buscando ? "Buscando na SEFAZ..." : "Buscar notas novas"}</span>
        {esperando && <span className="text-[10px] font-normal opacity-80 tnum" data-testid="fiscal-buscar-relogio">NF-e libera em {mmss(restante)}</span>}
      </span>
    </button>
  );
}
