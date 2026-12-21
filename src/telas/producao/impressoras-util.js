import { useEffect, useState } from "react";
import { dataBR } from "@/lib/format";

// Funções e constantes do painel de impressoras (aba Impressoras e modo TV).

export const TZ = "America/Sao_Paulo";
export const SEM_SINAL_MS = 30 * 60000;

export const hora = (iso) => (iso ? new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: TZ }) : "");
export const diaDe = (iso) => (iso ? new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso)) : "");
export const somaDias = (dia, n) => new Date(Date.parse(`${dia}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
export const kg = (g) => new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format((Number(g) || 0) / 1000);
export const simples = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function minutos(m) {
  if (m == null) return "";
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h} h ${m % 60} min` : `${h} h`;
}
export function duracao(seg) {
  if (seg == null) return "–";
  return minutos(Math.max(1, Math.round(seg / 60)));
}
export function haQuanto(iso, agora) {
  const m = Math.max(0, Math.round((agora - Date.parse(iso)) / 60000));
  if (m < 1) return "agora há pouco";
  if (m < 60) return `há ${m} min`;
  const h = Math.floor(m / 60);
  return h < 24 ? `há ${h} h${m % 60 ? ` ${m % 60} min` : ""}` : `em ${dataBR(diaDe(iso))} às ${hora(iso)}`;
}
/** Horário curto: só a hora se for hoje, senão dia/mês + hora. */
export function quando(iso, hoje) {
  if (!iso) return "";
  const d = diaDe(iso);
  return d === hoje ? hora(iso) : `${d.slice(8, 10)}/${d.slice(5, 7)} ${hora(iso)}`;
}

/** Minutos desde a meia-noite (fuso de Brasília) de um instante ISO. */
export function minutoDoDia(iso) {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(iso));
  const h = Number(p.find((x) => x.type === "hour")?.value || 0);
  const m = Number(p.find((x) => x.type === "minute")?.value || 0);
  return h * 60 + m;
}

/** Sem regra para o arquivo: tenta achar o modelo e a quantidade pelo nome ("Vaso Onda M x4" -> Vaso Onda M, 4). */
export function palpite(titulo, modelos) {
  const t = simples(titulo).replace(/\.(gcode\.)?3mf$/, "");
  const m = [...modelos].filter((x) => x.ativo && t.includes(simples(x.nome))).sort((a, b) => b.nome.length - a.nome.length)[0];
  const q = t.match(/(?:^|\s)x\s?(\d{1,3})(?:\s|$)/) || t.match(/(\d{1,3})\s?(?:un|pcs|pecas)\b/);
  return { modelo_id: m?.id || "", quantidade: q ? q[1] : "" };
}

/** Situação visual de uma impressora a partir do último estado recebido. */
export function situacaoDe(i, agora) {
  const semSinal = !i.estado_em || agora - Date.parse(i.estado_em) > SEM_SINAL_MS;
  if (!i.estado || semSinal) return { chave: "sem_sinal", rotulo: "Sem sinal", apagada: true };
  if (i.estado === "offline") return { chave: "offline", rotulo: "Desligada", apagada: true };
  if (i.estado === "imprimindo") return { chave: "imprimindo", rotulo: "Imprimindo" };
  if (i.estado === "pausada") return { chave: "pausada", rotulo: "Pausada" };
  if (i.estado === "falha") return { chave: "falha", rotulo: "Falha" };
  return { chave: "ociosa", rotulo: "Livre" };
}

/** Instante previsto para acabar: último sinal + minutos restantes que a impressora informou. */
export const fimPrevisto = (i) => (i.estado_em && i.restante_min != null ? Date.parse(i.estado_em) + i.restante_min * 60000 : null);

/** Relógio que anda a cada `ms` (só re-renderiza quem usa). */
export function useRelogio(ms = 1000) {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return agora;
}

/** "1:23:45" ou "12:05" até o fim previsto. */
export function regressiva(fim, agora) {
  const s = Math.max(0, Math.round((fim - agora) / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}
