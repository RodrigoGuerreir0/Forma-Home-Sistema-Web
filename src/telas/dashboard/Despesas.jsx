"use client";
import Link from "next/link";
import { ArrowRight, Wallet } from "lucide-react";
import { EstadoVazio } from "@/components/Estado";
import { COR, brlC } from "@/components/graficos";
import { useMontado } from "./comum";

/**
 * Link para Lançamentos já filtrado pela categoria e pelo mês (só saídas).
 * "Sem categoria" usa a situação sem_categoria; "Outras" não tem link (junta várias categorias).
 */
export function linkCategoria(item, ini, fim) {
  if (item.outras) return null;
  const p = new URLSearchParams({ inicio: ini, fim, tipo: "saida" });
  if (item.categoria_id) p.set("categoria_id", item.categoria_id);
  else p.set("situacao", "sem_categoria");
  return `/financeiro/lancamentos?${p.toString()}`;
}

/** "Para onde foi o dinheiro": barras que crescem em cascata; cada categoria abre Lançamentos filtrado. */
export function DespesasCategoria({ itens, ini, fim, testid = "despesas-categoria" }) {
  const montado = useMontado();
  if (!itens.length) {
    return <EstadoVazio compacto icone={Wallet} titulo="Nenhuma saída classificada neste mês" texto="Escolha outro mês no seletor ou classifique os lançamentos." testid="despesas-vazio" />;
  }
  const max = Math.max(1, ...itens.map((i) => Math.abs(i.valor)));
  const total = itens.reduce((t, i) => t + i.valor, 0);
  return (
    <div data-testid={testid}>
      <ul className="space-y-1">
        {itens.map((it, i) => {
          const pct = (Math.abs(it.valor) / max) * 100;
          const parte = total ? Math.round((it.valor / total) * 100) : 0;
          const href = linkCategoria(it, ini, fim);
          const conteudo = (
            <>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate text-neutro-700 group-hover:text-neutro-900">{it.nome}</span>
                <span className="flex items-center gap-2 shrink-0">
                  <span className="text-[10.5px] text-neutro-400 tnum">{parte}%</span>
                  <span className="tnum font-medium text-neutro-900">{brlC(it.valor)}</span>
                  {href && <ArrowRight className="h-3 w-3 text-neutro-300 transition-all duration-200 group-hover:translate-x-0.5 group-hover:text-brand-600" />}
                </span>
              </div>
              <div className="relative mt-1 h-2 rounded bg-neutro-100 overflow-hidden">
                <div className="absolute inset-y-0 left-0 rounded transition-[width] duration-700 ease-out group-hover:brightness-110"
                  style={{ width: montado ? `${Math.max(pct, 0.8)}%` : "0%", background: it.outras ? "#C9A58D" : COR.saidas, transitionDelay: `${i * 70}ms` }} />
              </div>
            </>
          );
          return (
            <li key={it.categoria_id || it.nome} data-categoria={it.categoria_id || ""}>
              {href ? (
                <Link href={href} className="group block rounded-lg px-2 py-1.5 -mx-2 hover:bg-neutro-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                  title={`Ver as saídas de ${it.nome} em Lançamentos`} data-testid={`despesa-linha-${i}`}>
                  {conteudo}
                </Link>
              ) : (
                <div className="block px-2 py-1.5 -mx-2" title={`${it.nome}: ${brlC(it.valor)}`} data-testid={`despesa-linha-${i}`}>{conteudo}</div>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-[11px] text-neutro-400">Clique numa categoria para ver os lançamentos dela no mês.</p>
    </div>
  );
}
