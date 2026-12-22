import { memo } from "react";
import { Link2, Undo2, Pencil, Trash2, Paperclip, Lightbulb, ArrowLeftRight, Check, CircleAlert, CircleCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SelectBusca } from "@/components/ui/select-busca";
import { criarCategoria } from "@/lib/categorias";
import { brl, dataBR } from "@/lib/format";
import { useEdicao } from "@/lib/edicao";
import { identificado } from "@/telas/financeiro/lancamentos/filtros";
import { Dica } from "@/telas/financeiro/lancamentos/Dica";

export const SEM = "__sem__";
export const APL = "apl:";

/**
 * Colunas da lista em telas largas, na ordem de um extrato de banco:
 * [seleção] | Data (só em telas bem largas) | Descrição + conta | Categoria | Valor | Saldo após | ações.
 * No celular cada lançamento vira um cartão.
 */
export const colunas = (comSelecao, comData) =>
  [comSelecao && "28px", comData && "52px", "minmax(0,1fr)", "minmax(150px,22%)", "104px", "116px", "96px"].filter(Boolean).join(" ");

/** Estilo das colunas (variáveis CSS usadas pelo cabeçalho e pelas linhas). */
export const estiloColunas = (comSelecao) => ({ "--cols": colunas(comSelecao, false), "--cols-xl": colunas(comSelecao, true) });
export const CLASSE_COLUNAS = "lg:grid lg:gap-3 lg:[grid-template-columns:var(--cols)] xl:[grid-template-columns:var(--cols-xl)]";

const nomeConta = (l) => `${l.conta_nome || "conta"}${l.banco && l.banco !== l.conta_nome ? ` (${l.banco})` : ""}`;

export const DICA_SALDO = (l) => (
  <>
    <b>Saldo da conta {nomeConta(l)} depois deste lançamento.</b>
    <br />É o saldo real do banco nesse momento: saldo inicial da conta mais tudo o que entrou e saiu nela até aqui, inclusive o que os filtros escondem. Deve bater com o extrato do banco.
  </>
);

function Transferencia({ l, onDesfazer }) {
  const podeEditar = useEdicao();
  return (
    <div className="flex items-center gap-1 min-w-0">
      <Dica className="min-w-0" texto="Dinheiro que só mudou de conta (aplicação ou resgate): não é despesa nem receita. Já está identificado.">
        <Badge variant="outline" className="bg-violet-50 text-violet-800 border-violet-200 min-w-0 truncate block" data-testid={`lanc-aplicacao-${l.id}`}>
          {l.conta_tipo === "aplicacao" ? (l.valor > 0 ? "Aplicação ← " : "Resgate → ") : (l.valor < 0 ? "Aplicação → " : "Resgate ← ")}{l.transferencia.conta_nome}
        </Badge>
      </Dica>
      {podeEditar && <Button variant="ghost" size="icon" className="h-7 w-7" title="Desfazer" aria-label="Desfazer aplicação" onClick={() => onDesfazer(l)} data-testid={`lanc-desfazer-aplicacao-${l.id}`}><Undo2 className="h-3.5 w-3.5" /></Button>}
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
        <Dica bloco className="mt-1 inline-flex items-center gap-1 text-xs text-neutro-500"
          texto="O sistema escolheu esta categoria sozinho porque outro lançamento com a mesma descrição já tinha sido classificado assim. Confira; se estiver errada, é só trocar.">
          <span className="inline-flex items-center gap-1 cursor-help" data-testid={`lanc-categoria-auto-${l.id}`}><Sparkles className="h-3 w-3" />Automática (descrição idêntica)</span>
        </Dica>
      )}
      {l.sugestao_aplicacao && (
        <div className="mt-1 flex items-center gap-2 text-xs text-violet-700" data-testid={`lanc-sugestao-aplicacao-${l.id}`}>
          <Dica texto="A descrição parece de aplicação ou resgate automático do banco. Confirmando, ele vira uma movimentação entre contas (não conta como despesa).">
            <span className="cursor-help">Parece aplicação automática</span>
          </Dica>
          {podeEditar && contasAplic.length === 1 && <button className="underline font-medium" onClick={() => onAplicar([l.id], contasAplic[0].id)} data-testid={`lanc-confirmar-aplicacao-${l.id}`}>Confirmar</button>}
        </div>
      )}
    </>
  );
}

/** Selo da situação: identificado (nada a fazer) ou pendente (falta categoria/nota). */
function Situacao({ l }) {
  const ok = identificado(l);
  const comNota = l.vinculos?.length || l.docs_fiscais?.length;
  const texto = ok ? (
    <><b>Identificado:</b> este lançamento já tem {l.transferencia ? "aplicação/resgate ligado" : comNota ? "nota fiscal ligada" : "categoria"}. Não precisa fazer nada.</>
  ) : (
    <><b>Pendente:</b> ainda não sabemos o que é este lançamento. Escolha uma categoria ao lado{l.valor < 0 ? " ou clique em Vincular para ligar a nota fiscal do pagamento" : ""}. O botão Conciliar mostra só os pendentes.</>
  );
  return (
    <Dica texto={texto}>
      <span className={`inline-flex cursor-help items-center gap-0.5 rounded px-1 py-0 text-[10px] font-semibold ${ok ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-800"}`}
        data-testid={`lanc-situacao-${l.id}`}>
        {ok ? <CircleCheck className="h-3 w-3" /> : <CircleAlert className="h-3 w-3" />}{ok ? "Identificado" : "Pendente"}
      </span>
    </Dica>
  );
}

/** Selos da descrição: transferência, notas, notas do Fiscal, sugestões, frete e devolução. */
function Selos({ l, onAbrir, onVincularDev }) {
  const podeEditar = useEdicao();
  return (
    <div className="flex flex-wrap gap-1 mt-1 empty:hidden">
      {l.par_transf && (
        <Dica texto={l.par_transf.automatico
          ? "Transferência entre contas: o sistema criou o lançamento espelho na outra conta. Quando o extrato dela for importado, a linha do banco é juntada com este."
          : "Transferência entre contas: este lançamento está ligado ao da outra conta (sai de uma, entra na outra). Não é despesa nem receita."}>
          <Badge variant="outline" className="bg-violet-50 text-violet-800 border-violet-200 gap-1 cursor-help">
            <ArrowLeftRight className="h-3 w-3" />{l.valor < 0 ? "para" : "de"} {l.par_transf.conta_nome}{l.par_transf.automatico ? " · criado automaticamente" : ""}
          </Badge>
        </Dica>
      )}
      {l.vinculos.map((v) => (
        <Dica key={v.nota_id} texto={`Nota fiscal de compra ${v.numero}${v.fornecedor ? ` de ${v.fornecedor}` : ""} ligada a este pagamento (${brl(v.valor)} pago por este lançamento).`}>
          <Badge variant="outline" className="bg-brand-50 text-brand-800 border-brand-200 cursor-help">NF {v.numero} · {brl(v.valor)}</Badge>
        </Dica>
      ))}
      {(l.docs_fiscais || []).map((d) => (
        <Dica key={d.doc_id} texto={`${d.tipo === "nfse" ? "Nota de serviço" : "Nota fiscal"} do Fiscal ligada a este lançamento · ${d.emitente_nome}${d.tipo === "nfe" && !d.importada ? ". Ainda não entrou no estoque." : ""}`}>
          <Badge variant="outline" className="bg-brand-50 text-brand-800 border-brand-200 cursor-help">
            {d.tipo === "nfse" ? "NFS-e" : "NF-e"} {d.numero} · {brl(d.valor_ligado)}
            {podeEditar && d.tipo === "nfe" && !d.importada && <button type="button" onClick={() => onAbrir(l)} className="ml-1 text-amber-700 underline">dar entrada no estoque</button>}
          </Badge>
        </Dica>
      ))}
      {podeEditar && l.sugestao_nota && (
        <Dica texto="Sugestão pelo valor e pela data: pode ser a nota deste pagamento. Clique para conferir e ligar.">
          <button type="button" onClick={() => onAbrir(l)} className="text-left text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5 inline-flex items-center gap-1 hover:bg-amber-100" data-testid={`lanc-sugestao-nota-${l.id}`}>
            <Lightbulb className="h-3 w-3 shrink-0" />
            <span>Sugestão: {l.sugestao_nota.rotulo} · {l.sugestao_nota.nome}{l.sugestao_nota.total > 1 ? ` (+${l.sugestao_nota.total - 1})` : ""}</span>
          </button>
        </Dica>
      )}
      {l.frete && (
        <Dica texto="Este pagamento é o frete das notas indicadas; o valor entra no custo delas.">
          <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-200 cursor-help" data-testid={`lanc-frete-${l.id}`}>Frete vinculado: {l.frete.notas.map((n) => `NF ${n.numero}`).join(", ")}</Badge>
        </Dica>
      )}
      {l.devolucao && (
        <Dica texto="Este crédito é o dinheiro de uma devolução ao fornecedor.">
          <Badge variant="outline" className="bg-brand-50 text-brand-800 border-brand-200 cursor-help" data-testid={`lanc-devolucao-${l.id}`}>Devolução · {l.devolucao.insumo_nome}{l.devolucao.fornecedor ? ` · ${l.devolucao.fornecedor}` : ""}</Badge>
        </Dica>
      )}
      {podeEditar && l.devolucao_sugerida && (
        <div className="text-xs text-brand-700 flex items-center gap-2" data-testid={`lanc-sugestao-devolucao-${l.id}`}>
          Parece devolução a receber ({l.devolucao_sugerida.insumo_nome})
          <button className="underline font-medium" onClick={() => onVincularDev(l)} data-testid={`lanc-vincular-devolucao-${l.id}`}>Vincular</button>
        </div>
      )}
    </div>
  );
}

/** Saldo da conta depois do lançamento (com o nome da conta quando a lista mistura contas). */
function SaldoApos({ l, mostrarConta, compacto = false }) {
  if (l.saldo_apos == null) return null;
  return (
    <Dica texto={DICA_SALDO(l)} className={compacto ? "inline-block" : "block"}>
      <span className={`inline-block cursor-help rounded-md tnum whitespace-nowrap font-semibold ${compacto ? "px-1.5 py-0.5 text-[11.5px]" : "px-2 py-1 text-[13px]"} ${l.saldo_apos < 0 ? "bg-red-50 text-red-700" : "bg-neutro-100/80 text-neutro-900"}`}>
        {compacto && <span className="font-normal text-neutro-500">Saldo{mostrarConta ? ` ${l.conta_nome}` : ""}: </span>}{brl(l.saldo_apos)}
      </span>
      {!compacto && mostrarConta && <span className="mt-0.5 block truncate text-[10.5px] text-neutro-500">{l.conta_nome}</span>}
    </Dica>
  );
}

/**
 * Um lançamento da lista. Em telas largas é uma linha em grade; no celular, um cartão.
 * par: linha de número par (zebrado). mostrarConta: a lista mistura contas (mostra o nome da conta no saldo).
 * saindo: 1 = acabou de ser resolvido (pisca verde), 2 = recolhendo (modo Conciliar).
 */
function LinhaLancamentoBase({
  l, par, mostrarConta, ultimoDoDia, categorias, contasAplic, selecionado, comSelecao, ativo, saindo,
  onSelecionar, onCategoria, onAbrir, onAnexos, onAplicar, onDesfazer, onVincularDev, onEditar, onExcluir,
}) {
  const podeEditar = useEdicao();
  const pendente = !identificado(l);
  const fundo = saindo ? "bg-green-50" : selecionado ? "bg-brand-50/70" : ativo ? "bg-argila-50/60" : `${par ? "bg-neutro-50" : "bg-white"} hover:bg-brand-50/40`;
  const entrada = l.valor > 0;
  return (
    <div className={`grid transition-[grid-template-rows,opacity] duration-500 ${saindo === 2 ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100"}`}
      data-testid={`lanc-row-${l.id}`} data-ultimo-do-dia={ultimoDoDia ? "" : undefined} data-pendente={pendente ? "" : undefined}
      data-selecionado={selecionado ? "" : undefined} aria-current={ativo ? "true" : undefined}>
      <div className={saindo ? "overflow-hidden" : "min-h-0"}>
        <div className={`relative border-b border-neutro-200 px-3 py-2.5 lg:items-start ${CLASSE_COLUNAS} transition-colors duration-300 ${fundo}`}
          style={estiloColunas(comSelecao)}>
          {ativo && <span aria-hidden className="absolute left-0 top-0 bottom-0 w-1 rounded-r bg-argila-400 animate-in fade-in duration-300" />}
          {comSelecao && (
            <div className="hidden lg:flex pt-1">
              <input type="checkbox" checked={!!selecionado} onChange={() => {}} onClick={(e) => onSelecionar(l, e)}
                className="h-4 w-4 cursor-pointer accent-brand-600" aria-label="Selecionar lançamento" data-testid={`lanc-selecionar-${l.id}`} />
            </div>
          )}
          {/* data (telas bem largas) */}
          <div className="hidden xl:block pt-0.5 text-[12px] text-neutro-600 tnum">{dataBR(l.data).slice(0, 5)}</div>
          {/* descrição + conta */}
          <div className="min-w-0 flex items-start gap-2">
            {comSelecao && (
              <input type="checkbox" checked={!!selecionado} onChange={() => {}} onClick={(e) => onSelecionar(l, e)}
                className="lg:hidden mt-1 h-4 w-4 cursor-pointer accent-brand-600" aria-label="Selecionar lançamento" />
            )}
            <div className="min-w-0 flex-1">
              <button type="button" onClick={() => onAbrir(l)} className="block w-full text-left text-[12.5px] font-medium leading-snug text-neutro-800 break-words hover:text-brand-800"
                title="Abrir detalhes" data-testid={`lanc-descricao-${l.id}`}>
                {saindo && <Check className="inline h-3.5 w-3.5 mr-1 text-green-600 animate-in zoom-in-50 spin-in-12 duration-300" />}
                {l.descricao}
              </button>
              <div className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-neutro-500">
                <span className="min-w-0 truncate" title={`${dataBR(l.data)} · ${nomeConta(l)}`}>
                  <span className="xl:hidden tnum">{dataBR(l.data)} · </span>{l.conta_nome}
                </span>
                <Situacao l={l} />
                {l.manual && (
                  <Dica texto="Lançamento digitado no sistema (não veio do extrato importado). Pode ser editado ou excluído.">
                    <Badge variant="outline" className="px-1.5 py-0 text-[10px] bg-neutro-100 text-neutro-700 border-neutro-300 cursor-help" data-testid={`lanc-manual-${l.id}`}>Manual</Badge>
                  </Dica>
                )}
              </div>
              {l.observacao && <div className="text-xs text-neutro-500">{l.observacao}</div>}
              <Selos l={l} onAbrir={onAbrir} onVincularDev={onVincularDev} />
            </div>
            {/* celular: valor e saldo após à direita */}
            <div className="lg:hidden flex flex-col items-end gap-1 text-right">
              <div className={`text-[13px] font-semibold tnum whitespace-nowrap ${entrada ? "text-green-700" : "text-red-700"}`}>{entrada ? "+" : ""}{brl(l.valor)}</div>
            </div>
          </div>
          {l.saldo_apos != null && (
            <div className="lg:hidden mt-1 flex justify-end" data-testid={`lanc-saldo-cel-${l.id}`}>
              <SaldoApos l={l} mostrarConta={mostrarConta} compacto />
            </div>
          )}
          {/* categoria */}
          <div className="min-w-0 mt-2 lg:mt-0">
            <CategoriaLanc l={l} categorias={categorias} contasAplic={contasAplic} onCategoria={onCategoria} onAplicar={onAplicar} onDesfazer={onDesfazer} />
          </div>
          {/* valor */}
          <div className={`hidden lg:block pt-1 text-right tnum whitespace-nowrap text-[13px] font-semibold ${entrada ? "text-green-700" : "text-red-700"}`}>
            {entrada ? "+" : ""}{brl(l.valor)}
          </div>
          {/* saldo após */}
          <div className="hidden lg:block min-w-0 text-right" data-testid={`lanc-saldo-${l.id}`}>
            <SaldoApos l={l} mostrarConta={mostrarConta} />
          </div>
          {/* ações */}
          <div className="mt-1 lg:mt-0 flex flex-wrap items-center justify-end">
            {(podeEditar || l.anexos_qtd > 0) && (
              <Dica texto={l.anexos_qtd ? `${l.anexos_qtd} comprovante(s) em PDF anexado(s). Clique para ver.` : "Anexar recibo, boleto ou comprovante (PDF) a este lançamento."}>
                <Button variant="ghost" size="sm" className={`px-2 ${l.anexos_qtd ? "text-brand-700" : "text-neutro-400 hover:text-neutro-700"}`}
                  aria-label={l.anexos_qtd ? `${l.anexos_qtd} PDF(s) anexado(s)` : "Anexar comprovante"} onClick={() => onAnexos(l)} data-testid={`lanc-anexos-${l.id}`}>
                  <Paperclip className="h-4 w-4" />{l.anexos_qtd > 0 && <span className="ml-0.5 text-xs font-semibold tnum">{l.anexos_qtd}</span>}
                </Button>
              </Dica>
            )}
            <Dica texto={!podeEditar ? "Ver detalhes do lançamento" : l.transferencia ? "Ver detalhes da aplicação/resgate" : l.valor < 0 ? "Ligar a nota fiscal deste pagamento (e ver os detalhes)" : "Ligar uma devolução a este recebimento (e ver os detalhes)"}>
              <Button variant="ghost" size="sm" className="px-2" aria-label={podeEditar ? "Vincular" : "Detalhes"} onClick={() => onAbrir(l)} data-testid={`lanc-abrir-${l.id}`}>
                <Link2 className="h-4 w-4" />
              </Button>
            </Dica>
            {podeEditar && l.manual && (
              <span className="inline-flex">
                <Button variant="ghost" size="icon" className="h-8 w-8" title="Editar" aria-label="Editar" onClick={() => onEditar(l)} data-testid={`lanc-editar-manual-${l.id}`}><Pencil className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-neutro-500 hover:text-red-600" title="Excluir" aria-label="Excluir" onClick={() => onExcluir(l)} data-testid={`lanc-excluir-manual-${l.id}`}><Trash2 className="h-4 w-4" /></Button>
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export const LinhaLancamento = memo(LinhaLancamentoBase);
