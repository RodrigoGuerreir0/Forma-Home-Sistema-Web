import { useMemo } from "react";
import { Minus, Plus, Package, Boxes, History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectBusca } from "@/components/ui/select-busca";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useResource } from "@/lib/api";
import { hojeISO, num } from "@/lib/format";
import { temConsumo, nomeConsumo, nomeCompra } from "@/lib/unidades";
import { entrada } from "@/lib/movimento";

const noventaDias = () => {
  const d = new Date(hojeISO() + "T12:00:00");
  d.setDate(d.getDate() - 90);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Itens mais baixados nos últimos 90 dias (só leitura das movimentações). */
function useMaisBaixados(produtos, insumos) {
  const params = useMemo(() => ({ inicio: noventaDias(), fim: hojeISO(), tipo: "baixa_manual", limite: 500 }), []);
  const { data } = useResource("/movimentacoes/operacoes", params);
  return useMemo(() => {
    if (!data?.operacoes) return { produto: [], insumo: [] };
    const porNome = new Map(produtos.map((p) => [p.nome, p.id]));
    const ids = new Set(insumos.map((i) => i.id));
    const cont = { produto: new Map(), insumo: new Map() };
    for (const g of data.operacoes) {
      if (g.produtos.length) {
        for (const p of g.produtos) { const id = porNome.get(p.nome); if (id) cont.produto.set(id, (cont.produto.get(id) || 0) + 1); }
      } else if (g.itens.length === 1 && ids.has(g.itens[0].insumo_id)) {
        const id = g.itens[0].insumo_id;
        cont.insumo.set(id, (cont.insumo.get(id) || 0) + 1);
      }
    }
    const top = (m) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id, n]) => ({ id, n }));
    return { produto: top(cont.produto), insumo: top(cont.insumo) };
  }, [data, produtos, insumos]);
}

/** Cartões dos itens mais baixados + busca com todos os itens. */
export function EscolhaItem({ alvo, alvoId, opcoes, produtos, insumos, onEscolher }) {
  const mais = useMaisBaixados(produtos, insumos)[alvo];
  const nome = (id) => opcoes.find((o) => o.id === id)?.nome;
  const rotulo = (o) => `${o.nome}${o.unidade ? ` (${nomeConsumo(o)})` : o.sku ? ` · ${o.sku}` : ""}${o.grupo === "uso_consumo" ? " · uso e consumo" : ""}`;
  return (
    <div className="space-y-2">
      <SelectBusca value={alvoId} onChange={onEscolher} placeholder={alvo === "produto" ? "Busque o produto" : "Busque o insumo"} busca="Nome ou SKU..."
        opcoes={opcoes.map((o) => [o.id, rotulo(o)])} testid="baixa-alvo-select" />
      {mais.length > 0 && (
        <div data-testid="baixa-recentes">
          <p className="mb-1.5 flex items-center gap-1.5 text-xs text-neutro-500"><History className="h-3.5 w-3.5" />Mais baixados nos últimos 90 dias</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {mais.filter((m) => nome(m.id)).map((m, i) => {
              const ativo = m.id === alvoId;
              const e = entrada(i, { passo: 40 });
              const Ic = alvo === "produto" ? Package : Boxes;
              return (
                <button key={m.id} type="button" onClick={() => onEscolher(m.id)} data-testid={`baixa-recente-${m.id}`} aria-pressed={ativo}
                  className={`group flex items-start gap-2 rounded-xl border px-2.5 py-2 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm ${ativo ? "border-brand-400 bg-brand-50 ring-1 ring-brand-300" : "bg-card hover:border-neutro-300"} ${e.className}`}
                  style={e.style}>
                  <Ic className={`mt-0.5 h-4 w-4 shrink-0 ${ativo ? "text-brand-600" : "text-neutro-400 group-hover:text-neutro-600"}`} />
                  <span className="min-w-0">
                    <span className="block text-xs font-medium text-neutro-800 line-clamp-2">{nome(m.id)}</span>
                    <span className="block text-[11px] text-neutro-500 tnum">{num(m.n)} {m.n === 1 ? "baixa" : "baixas"}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/** Quantidade com − / + e atalhos 1 / 5 / 10 / embalagem. */
export function Quantidade({ qtd, onQtd, insSel, emCompra, onEmCompra }) {
  const escolheUnidade = temConsumo(insSel);
  const n = Number(String(qtd).replace(",", ".")) || 0;
  const passo = (d) => onQtd(String(Math.max(0, Math.round((n + d) * 1000) / 1000)));
  const atalho = (v, compra = false) => { if (escolheUnidade) onEmCompra(compra); onQtd(String(v)); };
  const chip = (ativo) => `rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${ativo ? "bg-brand-600 text-white" : "bg-neutro-100 text-neutro-600 hover:bg-neutro-200"}`;
  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <div className="flex flex-1 min-w-0 items-center rounded-md border bg-card focus-within:ring-2 focus-within:ring-brand-300">
          <Button type="button" variant="ghost" size="icon" className="h-9 w-9 shrink-0" onClick={() => passo(-1)} disabled={n <= 0} title="Menos um" data-testid="baixa-qtd-menos"><Minus className="h-4 w-4" /></Button>
          <Input type="number" step="any" min="0" value={qtd} onChange={(e) => onQtd(e.target.value)} data-testid="baixa-qtd-input"
            className="h-9 border-0 text-center tnum focus-visible:ring-0 focus-visible:ring-offset-0 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none" />
          <Button type="button" variant="ghost" size="icon" className="h-9 w-9 shrink-0" onClick={() => passo(1)} title="Mais um" data-testid="baixa-qtd-mais"><Plus className="h-4 w-4" /></Button>
        </div>
        {escolheUnidade && (
          <Select value={emCompra ? "compra" : "consumo"} onValueChange={(v) => onEmCompra(v === "compra")}>
            <SelectTrigger className="w-32 shrink-0" data-testid="baixa-unidade-select"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="consumo">{nomeConsumo(insSel)}</SelectItem>
              <SelectItem value="compra">{nomeCompra(insSel)}</SelectItem>
            </SelectContent>
          </Select>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5" data-testid="baixa-qtd-atalhos">
        {[1, 5, 10].map((v) => (
          <button key={v} type="button" className={chip(n === v && !emCompra)} onClick={() => atalho(v)} data-testid={`baixa-qtd-${v}`}>{v}</button>
        ))}
        {escolheUnidade && (
          <button type="button" className={chip(n === 1 && emCompra)} onClick={() => atalho(1, true)} data-testid="baixa-qtd-embalagem">1 {nomeCompra(insSel)}</button>
        )}
      </div>
    </div>
  );
}
