import Link from "next/link";
import { AlertTriangle, ArrowRight, X } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Anel } from "@/components/Anel";
import { brl } from "@/lib/format";
import { entrada } from "@/lib/movimento";

const num = (v) => new Intl.NumberFormat("pt-BR").format(Number(v) || 0);
// cores fixas por posição (a venda direta é sempre cinza)
const CORES = ["#2B4ACB", "#E07B3F", "#1F9D74", "#D9A21B", "#7FA0E8", "#A9532F", "#5F6470"];
const COR_DIRETA = "#B9BCC4";

/** Valor do filtro de canal a partir do CNPJ do canal ("" = sem marketplace). */
export const chaveCanal = (cnpj) => cnpj || "direta";
export const corDoCanal = (canais, cnpj) => {
  if (!cnpj) return COR_DIRETA;
  const i = canais.filter((c) => c.cnpj).findIndex((c) => c.cnpj === cnpj);
  return CORES[Math.max(0, i) % CORES.length];
};
const pct = (v) => `${String(Math.round(v * 10) / 10).replace(".", ",")}%`;

/**
 * Faixa 100% por canal (marketplace) + um cartão por canal com o anel de devolução.
 * Clicar num canal filtra o painel inteiro; clicar de novo (ou em "Todos") tira o filtro.
 */
export function FaixaCanais({ canais, selecionado, onSelecionar, semCanal = 0, hrefNotas, hrefNomear }) {
  const total = canais.reduce((a, c) => a + c.valor, 0);
  if (!canais.length) return null;
  const ativo = (c) => selecionado === chaveCanal(c.cnpj);
  return (
    <Card className="shadow-none min-w-0" data-testid="faixa-canais">
      <CardContent className="p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-neutro-900">Vendas por canal</h3>
            <p className="text-xs text-neutro-500">Pelo intermediador da nota. Clique num canal para filtrar o painel.</p>
          </div>
          <div className="flex items-center gap-3">
            {selecionado && (
              <button type="button" onClick={() => onSelecionar("")} data-testid="canal-limpar"
                className="inline-flex items-center gap-1 rounded-full bg-lateral px-3 py-1 text-xs font-semibold text-white animate-in fade-in zoom-in-95 duration-300">
                Todos os canais <X className="h-3 w-3" />
              </button>
            )}
            {hrefNomear && <Link href={hrefNomear} className="text-xs text-brand-700 hover:underline whitespace-nowrap">Nomear canais</Link>}
          </div>
        </div>

        {/* faixa 100% */}
        <div className="flex h-3 w-full overflow-hidden rounded-full bg-neutro-100" role="img"
          aria-label={canais.map((c) => `${c.nome}: ${total ? pct((c.valor / total) * 100) : "0%"}`).join(", ")}>
          {canais.filter((c) => c.valor > 0).map((c) => (
            <button key={chaveCanal(c.cnpj)} type="button" onClick={() => onSelecionar(ativo(c) ? "" : chaveCanal(c.cnpj))}
              title={`${c.nome}: ${brl(c.valor)} (${pct((c.valor / (total || 1)) * 100)})`} tabIndex={-1}
              className={`h-full transition-all duration-500 first:rounded-l-full last:rounded-r-full hover:brightness-110 ${selecionado && !ativo(c) ? "opacity-25" : ""}`}
              style={{ width: `${(c.valor / (total || 1)) * 100}%`, background: corDoCanal(canais, c.cnpj) }} />
          ))}
        </div>

        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4" role="radiogroup" aria-label="Filtrar por canal" data-testid="vendas-canal">
          {canais.map((c, i) => {
            const a = ativo(c);
            const taxa = c.valor ? (c.devolucoes / c.valor) * 100 : c.devolucoes ? 100 : 0;
            const e = entrada(i, { passo: 50, limite: 8 });
            return (
              <button key={chaveCanal(c.cnpj)} type="button" role="radio" aria-checked={a} data-testid={`canal-${chaveCanal(c.cnpj)}`}
                onClick={() => onSelecionar(a ? "" : chaveCanal(c.cnpj))}
                className={`${e.className} group flex items-center gap-3 rounded-xl border p-3 text-left transition-all duration-300 hover:-translate-y-0.5 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400
                  ${a ? "border-brand-300 bg-brand-50 ring-1 ring-brand-300" : selecionado ? "bg-card opacity-60 hover:opacity-100" : "bg-card"}`}
                style={e.style}>
                <span className="h-8 w-1.5 shrink-0 rounded-full" style={{ background: corDoCanal(canais, c.cnpj) }} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-neutro-900" title={c.nome}>{c.nome}</span>
                  <span className="block tnum text-sm text-neutro-700">{brl(c.valor)}</span>
                  <span className="block text-xs text-neutro-500">
                    {num(c.qtd)} notas{total ? ` · ${pct((c.valor / total) * 100)}` : ""}
                  </span>
                </span>
                <span className="flex flex-col items-center gap-0.5" title={c.devolucoes ? `Devoluções: ${brl(c.devolucoes)} (${pct(taxa)} das vendas do canal)` : "Sem devoluções"}>
                  <Anel partes={[{ valor: Math.min(taxa, 100), cor: taxa >= 10 ? "stroke-red-500" : "stroke-argila-400" }]} total={100} tamanho="h-10 w-10" espessura={4}
                    rotulo={`Devolução ${pct(taxa)}`}>
                    <span className={`text-[10px] font-bold tnum ${taxa >= 10 ? "text-red-600" : "text-neutro-600"}`}>{Math.round(taxa)}%</span>
                  </Anel>
                  <span className="text-[10px] text-neutro-400">devol.</span>
                </span>
              </button>
            );
          })}
        </div>

        {(semCanal > 0 || (selecionado && hrefNotas)) && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs">
            {semCanal > 0 ? (
              <span className="inline-flex items-center gap-1.5 text-amber-800" data-testid="painel-sem-canal">
                <AlertTriangle className="h-3.5 w-3.5" />{num(semCanal)} nota(s) sem canal neste período
                {hrefNotas && <Link href={hrefNotas({ canal: "direta" })} className="font-semibold text-amber-900 underline underline-offset-2">Resolver</Link>}
              </span>
            ) : <span />}
            {selecionado && hrefNotas && (
              <Link href={hrefNotas({ canal: selecionado })} className="inline-flex items-center gap-1 text-brand-700 hover:underline" data-testid="canal-ver-notas">
                Ver as notas deste canal <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
