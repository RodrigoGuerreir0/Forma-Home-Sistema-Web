import { Paperclip, Receipt, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SelectBusca } from "@/components/ui/select-busca";
import { criarCategoria } from "@/lib/categorias";
import { useEdicao } from "@/lib/edicao";
import { brl, dataBR } from "@/lib/format";
import { PAG, SEM } from "@/telas/financeiro/cartoes/categoriasUso";

// colunas da lista em telas largas (com e sem a caixinha de seleção); no celular cada linha vira um cartão
export const GRADE_EDICAO = "md:grid md:grid-cols-[28px_84px_minmax(0,1fr)_112px_minmax(0,30%)_120px] md:items-start md:gap-3";
export const GRADE_LEITURA = "md:grid md:grid-cols-[84px_minmax(0,1fr)_112px_minmax(0,30%)_80px] md:items-start md:gap-3";

/** Categoria gravada da linha, no formato do seletor. */
export const catSalva = (l) => (l.pagamento ? PAG : l.categoria_id || SEM);

export function CabecalhoLista() {
  const podeEditar = useEdicao();
  return (
    <div className={`hidden ${podeEditar ? GRADE_EDICAO : GRADE_LEITURA} px-4 py-2 border-b text-[11px] font-semibold uppercase tracking-wide text-neutro-500`}>
      {podeEditar && <span />}
      <span>Data</span><span>Descrição</span><span className="text-right">Valor</span><span>Categoria</span><span />
    </div>
  );
}

/**
 * Uma compra/linha do extrato do cartão.
 * pincel: com o pincel ligado a linha inteira vira área de pintura (data-lanc + onPintar), e a categoria mostrada é a do rascunho.
 */
export function LinhaCompra({ l, opcoes, marcada, onMarcar, onCategoria, onAnexos, onNotas, onExcluir, pincel, rascunho, onPintar, anim }) {
  const podeEditar = useEdicao();
  const salva = catSalva(l);
  const mostrada = rascunho ?? salva;
  const mudou = rascunho != null && rascunho !== salva;
  const semCat = mostrada === SEM;
  const nome = opcoes.find(([id]) => id === mostrada)?.[1] || (mostrada === SEM ? "Sem categoria" : l.categoria_nome || "Sem categoria");
  return (
    <div data-testid={`cartao-linha-${l.id}`} data-lanc={pincel ? l.id : undefined}
      onPointerDown={pincel ? (e) => { if (e.button === 0 && !e.target.closest("button,input,a")) { e.preventDefault(); onPintar(l.id, true); } } : undefined}
      className={`relative px-4 py-3 border-b last:border-0 text-[12.5px] transition-colors duration-300 ${podeEditar ? GRADE_EDICAO : GRADE_LEITURA}
        ${marcada ? "bg-red-50/60" : mudou ? "bg-argila-50/70" : semCat && !pincel ? "bg-amber-50/30" : ""} ${pincel ? "cursor-cell select-none touch-none hover:bg-brand-50/60" : "hover:bg-neutro-50/60"} ${anim?.className || ""}`}
      style={anim?.style}>
      {podeEditar && (
        <span className="absolute right-3 top-3 md:static md:pt-0.5">
          <input type="checkbox" className="h-4 w-4 accent-brand-700" checked={marcada} onChange={onMarcar} aria-label="Selecionar linha" data-testid={`cartao-marcar-${l.id}`} />
        </span>
      )}
      {/* celular: data e valor na mesma linha */}
      <div className="flex items-baseline justify-between gap-3 pr-8 md:contents md:pr-0">
        <span className="tnum font-medium text-neutro-700 whitespace-nowrap">{dataBR(l.data)}</span>
        <span className="md:hidden tnum font-semibold">{l.valor < 0 ? brl(-l.valor) : <span className="text-green-700">+ {brl(l.valor)}</span>}</span>
      </div>
      <div className="mt-0.5 md:mt-0 min-w-0 leading-snug text-neutro-800 break-words">
        {l.descricao}
        {l.pagamento && <Badge variant="outline" className="ml-2 px-1.5 py-0 text-[10px] bg-neutro-100">Pagamento da fatura</Badge>}
        {l.manual && <Badge variant="outline" className="ml-2 px-1.5 py-0 text-[10px] bg-neutro-100 text-neutro-700 border-neutro-300" title="Lançado à mão; quando o extrato do banco for importado, a linha igual se junta a este lançamento">Manual</Badge>}
        {l.manual_original && <Badge variant="outline" className="ml-2 px-1.5 py-0 text-[10px] bg-violet-50 text-violet-800 border-violet-200" title={`Era o lançamento manual: ${l.manual_original.descricao}`}>conferido com manual</Badge>}
        {l.observacao && <div className="text-[11px] text-neutro-500">{l.observacao}</div>}
        {l.docs_fiscais.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1">
            {l.docs_fiscais.map((d) => <Badge key={d.id} variant="outline" className="bg-brand-50 text-brand-800 border-brand-200 text-[11px]" title={d.emitente_nome}>{d.tipo === "nfse" ? "NFS-e" : "NF-e"} {d.numero} · {brl(d.valor_ligado)}</Badge>)}
          </div>
        )}
      </div>
      <div className={`hidden md:block text-right tnum font-semibold ${l.valor < 0 ? "text-neutro-900" : "text-green-700"}`}>{l.valor < 0 ? brl(-l.valor) : `+ ${brl(l.valor)}`}</div>
      <div className="mt-2 md:mt-0 min-w-0">
        {podeEditar && !pincel ? (
          <SelectBusca onCriar={criarCategoria} value={salva} onChange={onCategoria} opcoes={opcoes} busca="Pesquisar classificação..." quebrar
            className={`bg-white text-[12.5px] min-h-8 py-1 ${semCat ? "border-amber-300 bg-amber-50" : ""}`} testid={`cartao-categoria-${l.id}`} />
        ) : (
          <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 ${pincel ? "border bg-white" : ""} ${semCat ? "text-amber-700" : "text-neutro-800"} ${mudou ? "border-argila-300 bg-argila-50 font-semibold text-argila-900" : ""}`}
            data-testid={`cartao-categoria-${l.id}`} data-categoria={mostrada}>
            <span key={mostrada} className={mudou ? "animate-in zoom-in-95 fade-in duration-300" : ""}>{mostrada === PAG ? "Pagamento da fatura (não é despesa)" : nome}</span>
            {mudou && (
              <span className="relative flex h-2 w-2" title="Alterado, ainda não salvo">
                <span className="absolute inline-flex h-full w-full rounded-full bg-argila-400 opacity-75 motion-safe:animate-ping" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-argila-500" />
              </span>
            )}
          </span>
        )}
        {!pincel && l.categoria_auto && l.categoria_id && <div className="mt-1 text-[11px] text-neutro-500">Automática (mesma descrição de antes)</div>}
      </div>
      <div className={`mt-1 md:mt-0 flex justify-end whitespace-nowrap ${pincel ? "opacity-40 pointer-events-none" : ""}`}>
        {(podeEditar || l.anexos_qtd > 0) && (
          <Button variant="ghost" size="sm" className={`px-2 ${l.anexos_qtd ? "text-brand-700" : "text-neutro-400 hover:text-neutro-700"}`} title={l.anexos_qtd ? `${l.anexos_qtd} arquivo(s) anexado(s)` : "Anexar comprovante ou nota (PDF, XML ou imagem)"} onClick={onAnexos} data-testid={`cartao-anexos-${l.id}`}>
            <Paperclip className="h-4 w-4" />{l.anexos_qtd > 0 && <span className="ml-0.5 text-xs font-semibold tnum">{l.anexos_qtd}</span>}
          </Button>
        )}
        {podeEditar && !l.pagamento && (
          <Button variant="ghost" size="sm" className={`px-2 ${l.docs_fiscais.length ? "text-brand-700" : "text-neutro-400 hover:text-neutro-700"}`} title="Ligar nota fiscal recebida (Fiscal)" onClick={onNotas} data-testid={`cartao-notas-${l.id}`}>
            <Receipt className="h-4 w-4" />
          </Button>
        )}
        {podeEditar && (
          <Button variant="ghost" size="sm" className="px-2 text-neutro-400 hover:text-red-600" title="Excluir esta linha" onClick={onExcluir} data-testid={`cartao-excluir-${l.id}`}>
            <Trash2 className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
}
