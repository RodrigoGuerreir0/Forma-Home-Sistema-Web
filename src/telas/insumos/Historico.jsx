"use client";
import { ArrowDownToLine, ArrowUpFromLine, History, Lock } from "lucide-react";
import { Estado, EstadoVazio } from "@/components/Estado";
import { SkeletonLinhas } from "@/components/ui/skeleton";
import { descricaoMov } from "@/components/MovTable";
import { useResource } from "@/lib/api";
import { brl, dataBR, TIPOS } from "@/lib/format";
import { entrada } from "@/lib/movimento";
import { qtdTexto } from "./comum";

const LIMITE = 30;

/** Últimas entradas e baixas do insumo (GET /movimentacoes?insumo_id=), na mesma unidade da lista. */
export function Historico({ insumo }) {
  const { data, error, reload } = useResource("/movimentacoes", { insumo_id: insumo.id, limit: LIMITE });
  if (error?.response?.status === 403) {
    return <EstadoVazio compacto icone={Lock} titulo="Histórico restrito" testid="insumo-historico-restrito"
      texto="Seu acesso não inclui o histórico de movimentações. Peça ao administrador." />;
  }
  return (
    <Estado data={data} error={error} reload={reload} carregando={<SkeletonLinhas n={4} colunas={3} />}
      vazio={Array.isArray(data) && !data.length && { icone: History, titulo: "Nenhuma movimentação ainda", texto: "Entradas de nota e baixas deste insumo aparecem aqui.", compacto: true, testid: "insumo-historico-vazio" }}>
      {(movs) => {
        // quantidade na unidade de hoje (movimentações antigas podem ter sido gravadas em outra unidade)
        const q = (m) => m.quantidade * (m.fator_unidade || 1);
        const entradas = movs.filter((m) => q(m) > 0).reduce((s, m) => s + q(m), 0);
        const saidas = movs.filter((m) => q(m) < 0).reduce((s, m) => s - q(m), 0);
        return (
          <div data-testid="insumo-historico">
            <div className="grid grid-cols-2 gap-2 mb-3">
              <div className="rounded-xl border bg-green-50/60 px-3 py-2">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-green-800"><ArrowDownToLine className="h-3.5 w-3.5" />Entrou</div>
                <div className="text-sm font-bold tnum text-neutro-900">{qtdTexto(insumo, entradas)}</div>
              </div>
              <div className="rounded-xl border bg-red-50/60 px-3 py-2">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-red-700"><ArrowUpFromLine className="h-3.5 w-3.5" />Saiu</div>
                <div className="text-sm font-bold tnum text-neutro-900">{qtdTexto(insumo, saidas)}</div>
              </div>
            </div>
            <ol className="relative space-y-1 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-px before:bg-neutro-200">
              {movs.map((m, k) => {
                const v = q(m);
                const e = entrada(k, { passo: 35, limite: 15 });
                return (
                  <li key={m.id} className={`relative flex items-start gap-3 rounded-lg py-1.5 pr-1 ${e.className}`} style={e.style} data-testid={`insumo-mov-${m.id}`}>
                    <span className={`relative z-10 mt-0.5 grid place-items-center h-6 w-6 shrink-0 rounded-full ring-4 ring-white ${v >= 0 ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                      {v >= 0 ? <ArrowDownToLine className="h-3 w-3" /> : <ArrowUpFromLine className="h-3 w-3" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-sm font-medium text-neutro-900">{TIPOS[m.tipo] || m.tipo}</span>
                        <span className={`whitespace-nowrap text-sm font-semibold tnum ${v >= 0 ? "text-green-700" : "text-red-700"}`}>
                          {v >= 0 ? "+" : "−"}{qtdTexto(insumo, Math.abs(v))}
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between gap-2 text-xs text-neutro-500">
                        <span className="truncate">{dataBR(m.data)} · {descricaoMov(m)}{m.produto_nome ? ` · ${m.produto_nome}` : ""}</span>
                        <span className="whitespace-nowrap tnum">{brl(m.custo_total)}</span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
            {movs.length >= LIMITE && <p className="mt-2 text-center text-xs text-neutro-500">Mostrando as {LIMITE} mais recentes. O histórico completo fica em Movimentações.</p>}
          </div>
        );
      }}
    </Estado>
  );
}
