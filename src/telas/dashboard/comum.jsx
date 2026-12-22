"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { nomeMes } from "@/components/graficos";

// ---------- datas ----------
const MESES_LONGOS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const mesLongo = (c) => `${MESES_LONGOS[Number(c.slice(5, 7)) - 1]} de ${c.slice(0, 4)}`;
export const diaLongo = (iso) => `${Number(iso.slice(8, 10))} de ${MESES_LONGOS[Number(iso.slice(5, 7)) - 1]} de ${iso.slice(0, 4)}`;
export function somaMes(c, d) {
  const dt = new Date(Number(c.slice(0, 4)), Number(c.slice(5, 7)) - 1 + d, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
}
export const fimDoMes = (c) => {
  const dt = new Date(Number(c.slice(0, 4)), Number(c.slice(5, 7)), 0);
  return `${c}-${String(dt.getDate()).padStart(2, "0")}`;
};
export const diasAte = (hoje, iso) => Math.round((new Date(iso + "T12:00:00") - new Date(hoje + "T12:00:00")) / 86400000);
export const quando = (n) => (n === 0 ? "hoje" : n === 1 ? "amanhã" : n < 0 ? `há ${-n} dia${n === -1 ? "" : "s"}` : `em ${n} dias`);

/** false no primeiro desenho e true logo depois: serve para números e barras "crescerem" ao entrar. */
export function useMontado() {
  const [m, setM] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setM(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return m;
}

/**
 * Selo que diz do que o quadro depende: "agora" (situação de hoje, o seletor não mexe)
 * ou o mês escolhido (brilha enquanto o mês novo carrega).
 */
export function Selo({ mes, carregando = false }) {
  if (!mes) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-green-700 ring-1 ring-green-200 shrink-0"
        title="Situação de hoje: o seletor de mês não muda este quadro" data-testid="selo-agora">
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75 motion-safe:animate-ping" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-green-500" />
        </span>
        agora
      </span>
    );
  }
  return (
    <span className={`relative overflow-hidden inline-flex items-center rounded-full px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide ring-1 shrink-0 transition-colors duration-300
      ${carregando ? "bg-brand-100 text-brand-800 ring-brand-300" : "bg-brand-50 text-brand-700 ring-brand-200"}`}
      title="Muda com o seletor de mês" data-testid="selo-mes">
      {carregando && <span className="absolute inset-0 -translate-x-full animate-brilho bg-gradient-to-r from-transparent via-white/80 to-transparent" />}
      <span className="relative">{nomeMes(mes)}</span>
    </span>
  );
}

/**
 * Selo dos saldos (card "Saldo nos bancos" e "Saldo por conta"): segue o seletor de mês.
 * Mês atual: "agora" (saldo de hoje). Mês passado: "fim de jun/26" (saldo no último dia do mês).
 */
export function SeloSaldo({ atual, ate, carregando = false }) {
  if (atual) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-green-700 ring-1 ring-green-200 shrink-0 whitespace-nowrap"
        title="Saldo de hoje. Escolha um mês passado no seletor para ver o saldo com que aquele mês terminou." data-testid="selo-saldo-agora">
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75 motion-safe:animate-ping" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-green-500" />
        </span>
        agora
      </span>
    );
  }
  return (
    <span className={`relative overflow-hidden inline-flex items-center rounded-full px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide ring-1 shrink-0 whitespace-nowrap transition-colors duration-300
      ${carregando ? "bg-brand-100 text-brand-800 ring-brand-300" : "bg-brand-50 text-brand-700 ring-brand-200"}`}
      title={`Saldo no fim do dia ${ate.slice(8, 10)}/${ate.slice(5, 7)}/${ate.slice(0, 4)}, último dia do mês escolhido. Muda com o seletor de mês.`} data-testid="selo-saldo-fim">
      {carregando && <span className="absolute inset-0 -translate-x-full animate-brilho bg-gradient-to-r from-transparent via-white/80 to-transparent" />}
      <span className="relative">fim de {nomeMes(ate.slice(0, 7))}</span>
    </span>
  );
}

/** Brilho passando por cima do quadro enquanto o mês novo carrega. */
export const BrilhoCarregando = ({ ativo }) =>
  ativo ? (
    <span aria-hidden className="pointer-events-none absolute inset-0 z-20 -translate-x-full animate-brilho bg-gradient-to-r from-transparent via-white/70 to-transparent" />
  ) : null;

export function Painel({ titulo, subtitulo, acao, selo, carregando = false, children, className = "", testid, style }) {
  return (
    <Card className={`relative overflow-hidden rounded-2xl shadow-none min-w-0 transition-opacity duration-300 ${carregando ? "opacity-70" : ""} ${className}`}
      data-testid={testid} aria-busy={carregando || undefined} style={style}>
      <BrilhoCarregando ativo={carregando} />
      <CardHeader className="pb-3 flex-row items-start justify-between gap-3 space-y-0">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-base">{titulo}</CardTitle>
            {selo}
          </div>
          {subtitulo && <p className="text-xs text-neutro-500 mt-1">{subtitulo}</p>}
        </div>
        {acao}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export const LinkVer = ({ href, children = "Ver tudo", testid }) => (
  <Link href={href} className="text-sm text-brand-700 hover:underline whitespace-nowrap inline-flex items-center gap-1 shrink-0 group" data-testid={testid}>
    {children} <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
  </Link>
);
