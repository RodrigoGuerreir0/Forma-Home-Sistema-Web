import { memo } from "react";
import { Link2, Undo2, Pencil, Trash2, Paperclip, Lightbulb, ArrowLeftRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SelectBusca } from "@/components/ui/select-busca";
import { criarCategoria } from "@/lib/categorias";
import { brl, dataBR } from "@/lib/format";
import { useEdicao } from "@/lib/edicao";
import { identificado } from "@/telas/financeiro/lancamentos/filtros";

export const SEM = "__sem__";
export const APL = "apl:";

/** Colunas da lista em telas largas (no celular cada lançamento vira um cartão). */
export const colunas = (mostrarSaldo, comSelecao) =>
  [comSelecao && "28px", "minmax(0,1fr)", "112px", "minmax(180px,27%)", mostrarSaldo && "120px", mostrarSaldo ? "136px" : "172px"].filter(Boolean).join(" ");

function Transferencia({ l, onDesfazer }) {
  const podeEditar = useEdicao();
  return (
    <div className="flex items-center gap-1 min-w-0">
      <Badge variant="outline" className="bg-violet-50 text-violet-800 border-violet-200 min-w-0 truncate block" data-testid={`lanc-aplicacao-${l.id}`}>
        {l.conta_tipo === "aplicacao" ? (l.valor > 0 ? "Aplicação ← " : "Resgate → ") : (l.valor < 0 ? "Aplicação → " : "Resgate ← ")}{l.transferencia.conta_nome}
      </Badge>
      {podeEditar && <Button variant="ghost" size="icon" className="h-7 w-7" title="Desfazer" onClick={() => onDesfazer(l)} data-testid={`lanc-desfazer-aplicacao-${l.id}`}><Undo2 className="h-3.5 w-3.5" /></Button>}
    </div>
  );
}

/** Seletor de categoria do lançamento (também usado no painel lateral). */
export function CategoriaLanc({ l, categorias, contasAplic, onCategoria, onAplicar, onDesfazer, className = "" }) {
  const podeEditar = useEdicao();
  if (l.transferencia) return <Transferencia l={l} onDesfazer={onDesfazer} />;
  const ok = identificado(l);
  return (
    <>
      {podeEditar ? (
        <SelectBusca onCriar={criarCategoria} value={l.categoria_id || SEM}
          onChange={(v) => (v.startsWith(APL) ? onAplicar([l.id], v.slice(APL.length)) : onCategoria(l, v === SEM ? null : v))}
          opcoes={[[SEM, "Sem categoria"], ...categorias.map((c) => [c.id, c.nome]),
            ...(l.conta_tipo !== "aplicacao" ? contasAplic.map((c) => [`${APL}${c.id}`, `Aplicação/resgate · ${c.nome}`]) : [])]}
          busca="Pesquisar classificação..." quebrar
          className={`bg-white text-[12.5px] min-h-8 py-1 ${!ok && l.valor < 0 ? "border-amber-300 bg-amber-50" : ""} ${className}`} testid={`lanc-categoria-${l.id}`} />
      ) : (
        <div className={`text-[12.5px] break-words ${l.categoria_id ? "text-neutro-800" : "text-neutro-400"}`} data-testid={`lanc-categoria-${l.id}`}>
          {categorias.find((c) => c.id === l.categoria_id)?.nome || "Sem categoria"}
        </div>
      )}
      {l.categoria_auto && l.categoria_id && (
        <div className="mt-1 text-xs text-neutro-500" data-testid={`lanc-categoria-auto-${l.id}`}>Automática (descrição idêntica)</div>
      )}
      {l.sugestao_aplicacao && (
        <div className="mt-1 flex items-center gap-2 text-xs text-violet-700" data-testid={`lanc-sugestao-aplicacao-${l.id}`}>
          Parece aplicação automática
          {podeEditar && contasAplic.length === 1 && <button className="underline font-medium" onClick={() => onAplicar([l.id], contasAplic[0].id)} data-testid={`lanc-confirmar-aplicacao-${l.id}`}>Confirmar</button>}
        </div>
      )}
    </>
  );
}

/** Selos da descrição: transferência, notas, notas do Fiscal, sugestões, frete e devolução. */
function Selos({ l, onAbrir, onVincularDev }) {
  const podeEditar = useEdicao();
  return (
    <div className="flex flex-wrap gap-1 mt-1 empty:hidden">
      {l.par_transf && (
        <Badge variant="outline" className="bg-violet-50 text-violet-800 border-violet-200 gap-1"
          title={l.par_transf.automatico ? "Criado automaticamente na outra conta; ao importar o extrato dela, junte com a linha do extrato" : "Ligado ao lançamento da outra conta"}>
          <ArrowLeftRight className="h-3 w-3" />{l.valor < 0 ? "para" : "de"} {l.par_transf.conta_nome}{l.par_transf.automatico ? " · criado automaticamente" : ""}
        </Badge>
      )}
      {l.vinculos.map((v) => <Badge key={v.nota_id} variant="outline" className="bg-brand-50 text-brand-800 border-brand-200">NF {v.numero} · {brl(v.valor)}</Badge>)}
      {(l.docs_fiscais || []).map((d) => (
        <Badge key={d.doc_id} variant="outline" className="bg-brand-50 text-brand-800 border-brand-200"
          title={d.tipo === "nfe" && !d.importada ? `${d.emitente_nome} · ainda não entrou no estoque` : d.emitente_nome}>
          {d.tipo === "nfse" ? "NFS-e" : "NF-e"} {d.numero} · {brl(d.valor_ligado)}
          {podeEditar && d.tipo === "nfe" && !d.importada && <button type="button" onClick={() => onAbrir(l)} className="ml-1 text-amber-700 underline">dar entrada no estoque</button>}
        </Badge>
      ))}
      {podeEditar && l.sugestao_nota && (
        <button type="button" onClick={() => onAbrir(l)} className="text-left text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5 inline-flex items-center gap-1 hover:bg-amber-100" data-testid={`lanc-sugestao-nota-${l.id}`}
          title="Sugestão pelo valor e pela data. Clique para conferir e ligar.">
          <Lightbulb className="h-3 w-3 shrink-0" />
          <span>Sugestão: {l.sugestao_nota.rotulo} · {l.sugestao_nota.nome}{l.sugestao_nota.total > 1 ? ` (+${l.sugestao_nota.total - 1})` : ""}</span>
        </button>
      )}
      {l.frete && <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-200" data-testid={`lanc-frete-${l.id}`}>Frete vinculado: {l.frete.notas.map((n) => `NF ${n.numero}`).join(", ")}</Badge>}
      {l.devolucao && <Badge variant="outline" className="bg-brand-50 text-brand-800 border-brand-200" data-testid={`lanc-devolucao-${l.id}`}>Devolução · {l.devolucao.insumo_nome}{l.devolucao.fornecedor ? ` · ${l.devolucao.fornecedor}` : ""}</Badge>}
      {podeEditar && l.devolucao_sugerida && (
        <div className="text-xs text-brand-700 flex items-center gap-2" data-testid={`lanc-sugestao-devolucao-${l.id}`}>
          Parece devolução a receber ({l.devolucao_sugerida.insumo_nome})
          <button className="underline font-medium" onClick={() => onVincularDev(l)} data-testid={`lanc-vincular-devolucao-${l.id}`}>Vincular</button>
        </div>
      )}
    </div>
  );
}

/**
 * Um lançamento da lista. Em telas largas é uma linha em grade; no celular, um cartão.
 * saindo: 1 = acabou de ser resolvido (pisca verde), 2 = recolhendo (modo Conciliar).
 */
function LinhaLancamentoBase({
  l, saldoApos, mostrarSaldo, ultimoDoDia, categorias, contasAplic, selecionado, comSelecao, ativo, saindo,
  onSelecionar, onCategoria, onAbrir, onAnexos, onAplicar, onDesfazer, onVincularDev, onEditar, onExcluir,
}) {
  const podeEditar = useEdicao();
  const pendente = !identificado(l);
  const fundo = saindo ? "bg-green-50" : selecionado ? "bg-brand-50/70" : ativo ? "bg-argila-50/60" : "bg-white hover:bg-neutro-50/70";
  return (
    <div className={`grid transition-[grid-template-rows,opacity] duration-500 ${saindo === 2 ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100"}`}
      data-testid={`lanc-row-${l.id}`} data-ultimo-do-dia={ultimoDoDia ? "" : undefined} data-pendente={pendente ? "" : undefined}
      data-selecionado={selecionado ? "" : undefined} aria-current={ativo ? "true" : undefined}>
      <div className="overflow-hidden">
        <div className={`relative border-b px-3 py-2.5 md:grid md:items-start md:gap-3 md:[grid-template-columns:var(--cols)] transition-colors duration-300 ${fundo}`}
          style={{ "--cols": colunas(mostrarSaldo, comSelecao) }}>
          {ativo && <span aria-hidden className="absolute left-0 top-0 bottom-0 w-1 rounded-r bg-argila-400 animate-in fade-in duration-300" />}
          {comSelecao && (
            <div className="hidden md:flex pt-1">
              <input type="checkbox" checked={!!selecionado} onChange={() => {}} onClick={(e) => onSelecionar(l, e)}
                className="h-4 w-4 cursor-pointer accent-brand-600" aria-label="Selecionar lançamento" data-testid={`lanc-selecionar-${l.id}`} />
            </div>
          )}
          {/* descrição */}
          <div className="min-w-0 flex items-start gap-2">
            {comSelecao && (
              <input type="checkbox" checked={!!selecionado} onChange={() => {}} onClick={(e) => onSelecionar(l, e)}
                className="md:hidden mt-1 h-4 w-4 cursor-pointer accent-brand-600" aria-label="Selecionar lançamento" />
            )}
            <div className="min-w-0 flex-1">
              <button type="button" onClick={() => onAbrir(l)} className="block w-full text-left text-[12.5px] leading-snug text-neutro-800 break-words hover:text-brand-800"
                title="Abrir detalhes" data-testid={`lanc-descricao-${l.id}`}>
                {saindo && <Check className="inline h-3.5 w-3.5 mr-1 text-green-600 animate-in zoom-in-50 spin-in-12 duration-300" />}
                {l.descricao}
              </button>
              <div className="text-[11px] text-neutro-500 truncate" title={`${dataBR(l.data)} · ${l.conta_nome}`}>
                <span className="md:hidden tnum">{dataBR(l.data)} · </span>{l.conta_nome}
                {l.manual && <Badge variant="outline" className="ml-2 px-1.5 py-0 text-[10px] bg-neutro-100 text-neutro-700 border-neutro-300" data-testid={`lanc-manual-${l.id}`}>Manual</Badge>}
              </div>
              {l.observacao && <div className="text-xs text-neutro-500">{l.observacao}</div>}
              <Selos l={l} onAbrir={onAbrir} onVincularDev={onVincularDev} />
            </div>
            <div className={`md:hidden text-[13px] font-semibold tnum whitespace-nowrap ${l.valor < 0 ? "text-red-700" : "text-green-700"}`}>{brl(l.valor)}</div>
          </div>
          {/* valor */}
          <div className={`hidden md:block text-right tnum whitespace-nowrap text-[12.5px] font-medium ${l.valor < 0 ? "text-red-700" : "text-green-700"}`}>{brl(l.valor)}</div>
          {/* categoria */}
          <div className="min-w-0 mt-2 md:mt-0">
            <CategoriaLanc l={l} categorias={categorias} contasAplic={contasAplic} onCategoria={onCategoria} onAplicar={onAplicar} onDesfazer={onDesfazer} />
          </div>
          {/* saldo após */}
          {mostrarSaldo && (
            <div className="hidden md:block text-right tnum whitespace-nowrap" data-testid={`lanc-saldo-${l.id}`}>
              {saldoApos != null && (
                <div title="Saldo da conta depois deste lançamento" className={`inline-block rounded-md px-2 py-1 text-[13px] font-semibold ${saldoApos < 0 ? "bg-red-50 text-red-700" : "bg-neutro-50 text-neutro-900"}`}>{brl(saldoApos)}</div>
              )}
            </div>
          )}
          {/* ações */}
          <div className="mt-1 md:mt-0 flex items-center justify-end whitespace-nowrap">
            {(podeEditar || l.anexos_qtd > 0) && (
              <Button variant="ghost" size="sm" className={`px-2 ${l.anexos_qtd ? "text-brand-700" : "text-neutro-400 hover:text-neutro-700"}`}
                title={l.anexos_qtd ? `${l.anexos_qtd} PDF(s) anexado(s)` : "Anexar recibo, boleto ou comprovante (PDF)"} onClick={() => onAnexos(l)} data-testid={`lanc-anexos-${l.id}`}>
                <Paperclip className="h-4 w-4" />{l.anexos_qtd > 0 && <span className="ml-0.5 text-xs font-semibold tnum">{l.anexos_qtd}</span>}
              </Button>
            )}
            <Button variant="ghost" size="sm" className="px-2" title={!podeEditar ? "Ver detalhes do lançamento" : l.valor < 0 ? "Vincular notas fiscais a este pagamento" : l.transferencia ? "Ver detalhes da aplicação/resgate" : "Vincular devolução a este recebimento"} onClick={() => onAbrir(l)} data-testid={`lanc-abrir-${l.id}`}>
              <Link2 className="h-4 w-4 xl:mr-1" /><span className="hidden xl:inline">{podeEditar ? "Vincular" : "Detalhes"}</span>
            </Button>
            {podeEditar && l.manual && (
              <span className="inline-flex">
                <Button variant="ghost" size="icon" className="h-8 w-8" title="Editar" onClick={() => onEditar(l)} data-testid={`lanc-editar-manual-${l.id}`}><Pencil className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-neutro-500 hover:text-red-600" title="Excluir" onClick={() => onExcluir(l)} data-testid={`lanc-excluir-manual-${l.id}`}><Trash2 className="h-4 w-4" /></Button>
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export const LinhaLancamento = memo(LinhaLancamentoBase);
