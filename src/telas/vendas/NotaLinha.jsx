import { useState } from "react";
import { toast } from "sonner";
import { ChevronRight, Download, Copy, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { brl, dataBR } from "@/lib/format";

const num = (v) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 }).format(Number(v) || 0);
export const fmtDoc = (d) => (d?.length === 14 ? d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5") : d?.length === 11 ? d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4") : d || "");
const COR_TIPO = { venda: "border border-green-200 bg-green-50 text-green-700", devolucao: "border border-red-200 bg-red-50 text-red-700", outra: "border border-neutro-200 bg-neutro-100 text-neutro-700" };
const chaveEmBlocos = (c) => (c || "").replace(/(\d{4})(?=\d)/g, "$1 ");

function Copiar({ texto, rotulo }) {
  const [ok, setOk] = useState(false);
  const copiar = async (e) => {
    e.stopPropagation();
    try { await navigator.clipboard.writeText(texto); setOk(true); toast.success(`${rotulo} copiada`); setTimeout(() => setOk(false), 1500); }
    catch { toast.error("Não foi possível copiar"); }
  };
  return (
    <button type="button" onClick={copiar} title={`Copiar ${rotulo.toLowerCase()}`} data-testid="nota-copiar-chave"
      className="inline-grid h-7 w-7 shrink-0 place-items-center rounded-md text-neutro-500 transition-colors hover:bg-neutro-100 hover:text-neutro-900">
      {ok ? <Check className="h-3.5 w-3.5 text-green-600 animate-in zoom-in-50 duration-200" /> : <Copy className="h-3.5 w-3.5" />}
    </button>
  );
}

function Campo({ rotulo, children }) {
  return (
    <div className="min-w-0">
      <div className="text-[11px] font-medium uppercase tracking-wide text-neutro-400">{rotulo}</div>
      <div className="text-sm text-neutro-800 break-words">{children || "—"}</div>
    </div>
  );
}

/** O que aparece ao abrir a nota: chave, dados do cliente, valores e itens. */
function Detalhe({ x }) {
  const itens = x.itens || [];
  return (
    <div className="border-t border-dashed bg-neutro-50/70 px-4 py-4 space-y-4 animate-in fade-in slide-in-from-top-2 duration-300" data-testid="nota-detalhe">
      <div className="flex items-center gap-1 rounded-lg border bg-white px-3 py-2">
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-medium uppercase tracking-wide text-neutro-400">Chave de acesso</div>
          <div className="tnum text-xs sm:text-sm text-neutro-800 break-all" data-testid="nota-chave">{chaveEmBlocos(x.chave)}</div>
        </div>
        <Copiar texto={x.chave} rotulo="Chave" />
      </div>
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <Campo rotulo="Emissão">{dataBR(x.data_emissao)}{x.serie ? ` · série ${x.serie}` : ""}</Campo>
        <Campo rotulo="Cliente">{[x.cliente_nome, fmtDoc(x.cliente_doc)].filter(Boolean).join(" · ")}</Campo>
        <Campo rotulo="Destino">{[x.cidade, x.uf].filter(Boolean).join(" / ")}</Campo>
        <Campo rotulo="Canal">{x.canal}{x.canal_deduzido ? " (deduzido)" : ""}</Campo>
        <Campo rotulo="Pedido">{x.pedido}</Campo>
        <Campo rotulo="Natureza">{x.natureza}</Campo>
        <Campo rotulo="Produtos · frete · desconto"><span className="tnum">{brl(x.valor_produtos)} · {brl(x.frete)} · {brl(x.desconto)}</span></Campo>
        <Campo rotulo="Impostos"><span className="tnum">{brl(x.impostos)}</span></Campo>
        {x.chave_referenciada && <div className="col-span-2"><Campo rotulo="Nota referenciada"><span className="tnum text-xs break-all">{chaveEmBlocos(x.chave_referenciada)}</span></Campo></div>}
      </div>
      <div>
        <div className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-neutro-400">Itens ({itens.length})</div>
        {!itens.length ? <p className="text-sm text-neutro-500">A nota não tem itens gravados.</p> : (
          <ul className="divide-y rounded-lg border bg-white text-sm" data-testid="nota-itens">
            {itens.map((i) => (
              <li key={i.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-3 py-2">
                <span className="min-w-0 flex-1 basis-56">
                  <span className="block truncate text-neutro-900" title={i.descricao}>{i.descricao}</span>
                  <span className="text-xs text-neutro-500">{[i.codigo && `cód. ${i.codigo}`, i.cfop && `CFOP ${i.cfop}`].filter(Boolean).join(" · ")}</span>
                </span>
                <span className="tnum text-xs text-neutro-600">{num(i.quantidade)} un.</span>
                <span className="tnum w-24 text-right font-medium">{brl(i.valor_total)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** Uma nota na caixa de entrada: linha compacta que abre no lugar mostrando itens e chave. */
export function NotaLinha({ x, aberta, onAlternar, style, className = "" }) {
  const cancelada = x.situacao !== "autorizada";
  const tecla = (e) => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onAlternar(); } };
  return (
    <li className={`${className} ${aberta ? "bg-white shadow-sm ring-1 ring-brand-200 relative z-[1] rounded-lg my-1" : ""} transition-shadow`} style={style} data-testid="nota-linha">
      <div role="button" tabIndex={0} aria-expanded={aberta} onClick={onAlternar} onKeyDown={tecla}
        className={`flex cursor-pointer items-center gap-2 sm:gap-3 px-3 sm:px-4 py-2.5 hover:bg-neutro-50/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-400 ${cancelada ? "opacity-60" : ""}`}>
        <ChevronRight className={`h-4 w-4 shrink-0 text-neutro-400 transition-transform duration-300 ${aberta ? "rotate-90 text-brand-600" : ""}`} />
        <span className="hidden sm:block w-16 shrink-0 tnum text-sm text-neutro-700">{x.numero}</span>
        <span className="hidden sm:block w-[92px] shrink-0">
          <span className={`text-xs font-medium rounded px-2 py-0.5 ${COR_TIPO[x.tipo]}`}>{x.tipo_nome}</span>
          {cancelada && <span className="block text-xs text-red-600 mt-0.5">{x.situacao}</span>}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm text-neutro-900" title={x.cliente_nome}>{x.cliente_nome || "—"}</span>
          <span className="block truncate text-xs text-neutro-500">
            <span className="sm:hidden">nº {x.numero} · {x.tipo_nome}{cancelada ? ` (${x.situacao})` : ""} · </span>
            {[x.uf, x.pedido && `pedido ${x.pedido}`, x.tipo === "outra" && x.natureza].filter(Boolean).join(" · ")}
            <span className="lg:hidden">{x.canal ? ` · ${x.canal}` : ""}</span>
          </span>
        </span>
        <span className="hidden lg:block w-[170px] shrink-0 truncate text-xs text-neutro-600"
          title={x.canal_deduzido ? `${x.canal}: a nota não informa o intermediador; canal deduzido pelo pagamento ou escolhido à mão` : x.canal}>
          {x.canal}{x.canal_deduzido && <span className="text-neutro-400"> *</span>}
        </span>
        <span className={`w-24 sm:w-28 shrink-0 text-right text-sm font-semibold tnum ${x.tipo === "devolucao" ? "text-red-700" : "text-neutro-900"}`}>
          {x.tipo === "devolucao" ? "−" : ""}{brl(x.valor_total)}
        </span>
        <Button asChild variant="ghost" size="icon" className="h-8 w-8 shrink-0 text-neutro-400" title="Baixar XML">
          <a href={`/api/vendas/notas/${x.id}/xml`} onClick={(e) => e.stopPropagation()} data-testid="nota-baixar-xml"><Download className="h-4 w-4" /></a>
        </Button>
      </div>
      {aberta && <Detalhe x={x} />}
    </li>
  );
}
