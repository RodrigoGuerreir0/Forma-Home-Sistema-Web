import { useState } from "react";
import Link from "next/link";
import { Plus, Minus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { num, Bolinha } from "./comum";

/** Combinações que acabam em até tantos dias pela média de saída ficam com a borda pulsando. */
export const ALERTA_DIAS = 7;

export const emAlerta = (i) => i && i.cobertura_dias != null && i.cobertura_dias <= ALERTA_DIAS;

export const textoCobertura = (i) =>
  i?.cobertura_dias == null ? "sem saída nos últimos 30 dias" : i.cobertura_dias === 0 ? "já acabou" : `dá para ${num(i.cobertura_dias)} dia(s)`;

export const linkPara = (aba, modelo_id, cor_id) => `/producao/${aba}?modelo=${encodeURIComponent(modelo_id)}&cor=${encodeURIComponent(cor_id)}`;

/** Detalhe de uma célula modelo × cor com os atalhos para lançar ou baixar já preenchidos. */
function DetalheCelula({ m, c, item, podeLancar, podeBaixar }) {
  const v = item?.saldo || 0;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Bolinha hex={c.hex} className="h-4 w-4" />
        <span className="text-sm font-semibold text-neutro-900 truncate">{m.nome} · {c.nome}</span>
      </div>
      <dl className="grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-lg bg-neutro-50 p-2"><dt className="text-neutro-500">Em estoque</dt><dd className="text-lg font-semibold tnum text-neutro-900">{num(v)}</dd></div>
        <div className="rounded-lg bg-neutro-50 p-2"><dt className="text-neutro-500">Saída por dia</dt><dd className="text-lg font-semibold tnum text-neutro-900">{String(item?.saida_media_dia || 0).replace(".", ",")}</dd></div>
      </dl>
      <p className={`text-xs ${emAlerta(item) ? "text-red-700 font-medium" : "text-neutro-500"}`} data-testid="celula-cobertura">{textoCobertura(item)}</p>
      <div className="grid grid-cols-2 gap-2">
        {podeLancar && <Button asChild size="sm"><Link href={linkPara("lancar", m.id, c.id)} data-testid="celula-lancar"><Plus className="h-4 w-4" />Lançar</Link></Button>}
        {podeBaixar && <Button asChild size="sm" variant="outline" className={podeLancar ? "" : "col-span-2"}>
          <Link href={linkPara("baixa", m.id, c.id)} data-testid="celula-baixar"><Minus className="h-4 w-4" />Baixar</Link>
        </Button>}
      </div>
    </div>
  );
}

/** Célula da matriz: cor pela quantidade, entra em cascata diagonal, pulsa se vai faltar e abre o detalhe ao clicar. */
function Celula({ m, c, item, maxCel, r, k, apagada, clicavel, podeLancar, podeBaixar, grande = false }) {
  const v = item?.saldo || 0;
  const forca = v > 0 ? 0.07 + (v / maxCel) * 0.38 : 0;
  const alerta = emAlerta(item);
  const conteudo = (
    <div className={`relative rounded-md tnum animate-in fade-in zoom-in-95 fill-mode-both duration-500 transition-opacity
      ${grande ? "py-2 text-base" : "py-1.5"} ${v < 0 ? "text-red-600" : v ? "text-neutro-900 font-medium" : "text-neutro-300"} ${apagada ? "opacity-20" : ""}
      ${clicavel ? "cursor-pointer hover:ring-2 hover:ring-brand-300" : ""}`}
      style={{ background: v > 0 ? `rgba(43,74,203,${forca})` : "transparent", animationDelay: `${Math.min(900, (r + k) * 35)}ms` }}
      title={`${m.nome} ${c.nome}: ${v}${item?.cobertura_dias != null ? ` · ${textoCobertura(item)}` : ""}`}
      data-testid="celula-estoque" data-modelo={m.id} data-cor={c.id} data-alerta={alerta ? "sim" : "nao"}>
      {alerta && <span aria-hidden className="pointer-events-none absolute inset-0 rounded-md border-2 border-red-500 animate-pulse" />}
      {v || "–"}
    </div>
  );
  if (!clicavel) return conteudo;
  return (
    <Popover>
      <PopoverTrigger asChild><button type="button" className="block w-full text-center" aria-label={`${m.nome} ${c.nome}: ${v} em estoque`}>{conteudo}</button></PopoverTrigger>
      <PopoverContent className="w-64 p-3" data-testid="celula-detalhe">
        <DetalheCelula m={m} c={c} item={item} podeLancar={podeLancar} podeBaixar={podeBaixar} />
      </PopoverContent>
    </Popover>
  );
}

/**
 * Saldo por modelo e cor. Tabela no computador, cartões no celular.
 * Clicar no cabeçalho (ou na ficha) de uma cor destaca só ela e esmaece o resto.
 */
export function MatrizEstoque({ matriz, itemDe, maxCel, total, podeLancar, podeBaixar }) {
  const [destaque, setDestaque] = useState(null);
  const clicavel = podeLancar || podeBaixar;
  const alternar = (id) => setDestaque((d) => (d === id ? null : id));
  const comuns = { maxCel, clicavel, podeLancar, podeBaixar };

  return (
    <>
      {/* fichas de cor: filtro rápido (no celular é o único jeito de destacar) */}
      <div className="flex flex-wrap items-center gap-1.5 mb-3" data-testid="destaque-cores">
        {matriz.cores.map((c) => (
          <button key={c.id} type="button" onClick={() => alternar(c.id)} aria-pressed={destaque === c.id} data-testid="destaque-cor" data-id={c.id}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-all duration-200
              ${destaque === c.id ? "border-brand-600 bg-brand-50 text-brand-900 font-semibold" : destaque ? "opacity-50 hover:opacity-100" : "hover:bg-neutro-50 text-neutro-700"}`}>
            <Bolinha hex={c.hex} />{c.nome}<span className="tnum text-neutro-500">{num(c.total)}</span>
          </button>
        ))}
        {destaque && (
          <button type="button" onClick={() => setDestaque(null)} className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs text-neutro-500 hover:text-neutro-800 animate-in fade-in duration-200" data-testid="destaque-limpar">
            <X className="h-3 w-3" />Todas
          </button>
        )}
      </div>

      {/* computador: tabela */}
      <div className="hidden sm:block overflow-x-auto">
        <table className="w-full text-sm" data-testid="matriz-estoque">
          <thead>
            <tr className="text-xs text-neutro-500 border-b">
              <th className="text-left font-medium py-2 pr-3 min-w-[140px]">Modelo</th>
              {matriz.cores.map((c) => (
                <th key={c.id} className={`font-medium py-2 px-2 text-center min-w-[72px] transition-opacity duration-300 ${destaque && destaque !== c.id ? "opacity-30" : ""}`}>
                  <button type="button" onClick={() => alternar(c.id)} className={`inline-flex items-center gap-1.5 rounded-full px-1.5 py-0.5 hover:bg-neutro-100 ${destaque === c.id ? "bg-brand-50 text-brand-900" : ""}`}
                    title="Destacar esta cor">
                    <Bolinha hex={c.hex} />{c.nome}
                  </button>
                </th>
              ))}
              <th className="font-medium py-2 pl-3 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="tnum">
            {matriz.modelos.map((m, r) => (
              <tr key={m.id} className="border-b last:border-0">
                <td className="py-1.5 pr-3 font-medium text-neutro-800">{m.nome}</td>
                {matriz.cores.map((c, k) => (
                  <td key={c.id} className="py-1 px-1 text-center">
                    <Celula m={m} c={c} item={itemDe(m.id, c.id)} r={r} k={k} apagada={destaque && destaque !== c.id} {...comuns} />
                  </td>
                ))}
                <td className="py-1.5 pl-3 text-right font-semibold">{num(destaque ? m.celulas[destaque] || 0 : m.total)}</td>
              </tr>
            ))}
            <tr className="border-t-2 text-neutro-600">
              <td className="py-2 pr-3 font-medium">Total</td>
              {matriz.cores.map((c) => <td key={c.id} className={`py-2 px-2 text-center font-medium transition-opacity ${destaque && destaque !== c.id ? "opacity-30" : ""}`}>{num(c.total)}</td>)}
              <td className="py-2 pl-3 text-right font-semibold text-neutro-900">{num(total)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* celular: um cartão por modelo */}
      <div className="sm:hidden space-y-2" data-testid="cartoes-estoque">
        {matriz.modelos.map((m, r) => {
          const cores = matriz.cores.filter((c) => m.celulas[c.id] || emAlerta(itemDe(m.id, c.id)));
          return (
            <div key={m.id} className="rounded-xl border p-3 animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-500" style={{ animationDelay: `${Math.min(600, r * 50)}ms` }}>
              <div className="flex items-center justify-between mb-2">
                <span className="font-semibold text-neutro-900">{m.nome}</span>
                <span className="text-sm font-semibold tnum text-neutro-700">{num(destaque ? m.celulas[destaque] || 0 : m.total)}</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {cores.map((c, k) => (
                  <div key={c.id} className="min-w-0">
                    <div className="flex items-center gap-1 text-[11px] text-neutro-500 truncate"><Bolinha hex={c.hex} className="h-2.5 w-2.5" />{c.nome}</div>
                    <Celula m={m} c={c} item={itemDe(m.id, c.id)} r={r} k={k} apagada={destaque && destaque !== c.id} grande {...comuns} />
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
