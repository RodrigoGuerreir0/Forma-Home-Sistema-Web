import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCategorias } from "@/lib/categorias";
import { FileSpreadsheet, Plus, ArrowLeftRight, CheckCheck, FileUp, SearchX, HelpCircle, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SkeletonLinhas } from "@/components/ui/skeleton";
import { EstadoErro, EstadoVazio } from "@/components/Estado";
import { useApi, useResource, errMsg } from "@/lib/api";
import { brl, dataBR } from "@/lib/format";
import { entrada } from "@/lib/movimento";
import { AnexosLancamentoDialog } from "@/telas/financeiro/LancamentoDialog";
import { ManualDialog } from "@/telas/financeiro/ManualDialog";
import { IguaisDialog } from "@/telas/financeiro/IguaisDialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useEdicao, SoEdicao } from "@/lib/edicao";
import { TODOS, PADRAO, CHAVE_FILTROS, filtrosSalvos, filtrosDaUrl, paramsLista, identificado } from "@/telas/financeiro/lancamentos/filtros";
import { FiltrosCompactos } from "@/telas/financeiro/lancamentos/FiltrosCompactos";
import { LinhaLancamento, estiloColunas, CLASSE_COLUNAS } from "@/telas/financeiro/lancamentos/LinhaLancamento";
import { Dica } from "@/telas/financeiro/lancamentos/Dica";
import { SugeridasBar, SaldoConsolidado, ConferirTransferencias } from "@/telas/financeiro/lancamentos/Pecas";
import { useFilaConciliar, BarraConciliar, FilaZerada } from "@/telas/financeiro/lancamentos/Conciliar";
import { BarraLote } from "@/telas/financeiro/lancamentos/BarraLote";
import { PerguntaIguais } from "@/telas/financeiro/lancamentos/PerguntaIguais";
import { PainelLancamento } from "@/telas/financeiro/lancamentos/PainelLancamento";
import { Paginacao } from "@/components/Paginacao";
import { usePaginacaoFila } from "@/telas/financeiro/lancamentos/paginacao";

// a API devolve no máximo esta quantidade por consulta (take: 20000 em listarLancamentos)
const LIMITE_API = 20000;

const SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const diaSemana = (iso) => SEMANA[new Date(`${iso}T12:00:00`).getDay()];
const ehCampo = (el) => !!el?.closest?.("input, textarea, select, [contenteditable='true'], [role='listbox'], [role='option'], [role='menu'], [role='dialog']");

const filtrado = (f) => f.tipo !== TODOS || f.situacao !== TODOS || !!f.busca || !!f.valor || f.categoria !== TODOS;

/**
 * Cabeçalho fixo de cada dia: quanto entrou, quanto saiu e o líquido do dia.
 * Com uma conta só escolhida, mostra também o saldo dela no fim do dia (o "saldo geral" de todas as contas saiu: confundia).
 */
function CabecalhoDia({ data, itens, saldoDia, contaNome, comFiltro, fixo, continuacao }) {
  const ent = itens.reduce((s, l) => s + (l.valor > 0 ? l.valor : 0), 0);
  const sai = itens.reduce((s, l) => s + (l.valor < 0 ? l.valor : 0), 0);
  const liq = ent + sai;
  const dosMostrados = comFiltro ? " Conta só os lançamentos mostrados com os filtros atuais." : "";
  return (
    <div className={`${fixo ? "sticky top-14 md:top-0" : ""} z-10 flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-t border-neutro-300 bg-neutro-100/95 px-3 py-1.5 backdrop-blur`}
      data-testid={`lanc-dia-${data}`} role="presentation">
      <span className="text-[12.5px] font-bold text-neutro-900 tnum">{dataBR(data)}</span>
      <span className="text-[11px] uppercase tracking-wide text-neutro-500">{diaSemana(data)}</span>
      <span className="text-[11px] text-neutro-500">{itens.length} lançamento(s)</span>
      {continuacao && <Dica texto="Este dia começou na página anterior; os totais ao lado somam o dia inteiro."><span className="text-[11px] italic text-neutro-500 cursor-help">continuação</span></Dica>}
      <span className="ml-auto flex flex-wrap items-center justify-end gap-x-3 gap-y-0.5 text-[11.5px] tnum">
        <Dica texto={`Soma de tudo o que entrou nas contas neste dia.${dosMostrados}`}>
          <span className="cursor-help text-green-700" data-testid={`lanc-entrou-dia-${data}`}><span className="text-neutro-500">Entrou </span>+{brl(ent)}</span>
        </Dica>
        <Dica texto={`Soma de tudo o que saiu das contas neste dia.${dosMostrados}`}>
          <span className="cursor-help text-red-700" data-testid={`lanc-saiu-dia-${data}`}><span className="text-neutro-500">Saiu </span>{brl(sai)}</span>
        </Dica>
        <Dica texto={`Entradas menos saídas do dia: quanto o saldo subiu (positivo) ou desceu (negativo) com o movimento deste dia.${dosMostrados}`}>
          <span className={`cursor-help font-semibold ${liq < 0 ? "text-red-700" : "text-neutro-800"}`}><span className="font-normal text-neutro-500">Líquido </span>{liq > 0 ? "+" : ""}{brl(liq)}</span>
        </Dica>
        {saldoDia != null && (
          <Dica texto={`Saldo da conta ${contaNome || ""} no fim deste dia, depois de todos os lançamentos do dia (mesmo os escondidos pelos filtros). Deve bater com o extrato do banco.`}>
            <span className={`cursor-help rounded-md px-1.5 py-0.5 font-semibold ${saldoDia < 0 ? "bg-red-50 text-red-700" : "bg-white text-neutro-900 border"}`}
              data-testid={`lanc-saldo-dia-${data}`}>
              <span className="font-normal text-neutro-500">Saldo no fim do dia </span>{brl(saldoDia)}
            </span>
          </Dica>
        )}
      </span>
    </div>
  );
}

const CHAVE_AJUDA = "fin.lancamentos.ajuda";

/** "Como ler este extrato": ajuda curta, recolhível (a escolha fica salva no navegador). */
function ComoLer() {
  const [aberta, setAberta] = useState(true);
  useEffect(() => { if (localStorage.getItem(CHAVE_AJUDA) === "0") setAberta(false); }, []);
  const alternar = () => setAberta((a) => { localStorage.setItem(CHAVE_AJUDA, a ? "0" : "1"); return !a; });
  return (
    <div className="mb-3 rounded-xl border border-brand-200 bg-brand-50/50 text-[12.5px] text-neutro-700" data-testid="lanc-como-ler">
      <button type="button" onClick={alternar} aria-expanded={aberta} className="flex w-full items-center gap-2 px-3 py-2 text-left font-medium text-brand-800"
        data-testid="lanc-como-ler-btn">
        <HelpCircle className="h-4 w-4 shrink-0" />Como ler este extrato
        <ChevronDown className={`ml-auto h-4 w-4 transition-transform ${aberta ? "rotate-180" : ""}`} />
      </button>
      {aberta && (
        <ul className="grid gap-x-6 gap-y-1 border-t border-brand-200 px-3 py-2 sm:grid-cols-2 animate-in fade-in duration-200">
          <li>• Os lançamentos estão em ordem de data, como no extrato do banco, agrupados por dia.</li>
          <li>• <span className="text-green-700 font-medium">Verde (+)</span> é dinheiro que entrou; <span className="text-red-700 font-medium">vermelho (−)</span> é dinheiro que saiu.</li>
          <li>• <b>Saldo após</b>: quanto ficou na conta depois daquele lançamento. Confira com o extrato do banco.</li>
          <li>• No topo de cada dia: quanto <b>entrou</b>, quanto <b>saiu</b> e o <b>líquido</b> do dia.</li>
          <li>• <span className="rounded bg-amber-50 px-1 text-[11px] font-semibold text-amber-800">Pendente</span> falta escolher a categoria ou ligar a nota; <span className="rounded bg-green-50 px-1 text-[11px] font-semibold text-green-700">Identificado</span> já está resolvido.</li>
          <li>• Passe o mouse sobre os números e selos para ver o que significam. O botão <b>Conciliar</b> mostra só os pendentes.</li>
        </ul>
      )}
    </div>
  );
}

export default function Lancamentos() {
  const api = useApi();
  const podeEditar = useEdicao();
  const sp = useSearchParams();
  const spKey = sp?.toString() || "";
  const inicioUrl = useMemo(() => filtrosDaUrl(sp), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [f, setF] = useState(() => inicioUrl?.filtros || filtrosSalvos());
  const [conciliar, setConciliar] = useState(() => !!inicioUrl?.conciliar);
  const [abertoId, setAbertoId] = useState(() => inicioUrl?.lanc || null);
  const [anexosDe, setAnexosDe] = useState(null);
  const { data: contas, reload: reloadContas } = useResource("/fin/contas");
  const { data: categorias } = useCategorias();

  // filtros pela URL (Dashboard, Visão geral, Conferência contábil, Importar extrato): têm prioridade sobre os salvos;
  // depois de aplicados, a barra de endereço volta limpa
  const primeira = useRef(true);
  useEffect(() => {
    const u = primeira.current ? inicioUrl : filtrosDaUrl(sp);
    primeira.current = false;
    if (!u) return;
    if (u.filtros) setF(u.filtros);
    if (u.conciliar) setConciliar(true);
    if (u.lanc) setAbertoId(u.lanc);
    window.history.replaceState(null, "", window.location.pathname);
  }, [spKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const params = paramsLista(f);
  const chaveFiltros = JSON.stringify(params);
  const { data, error, reload: reloadLista } = useResource("/fin/lancamentos", params);
  const paramsSaldo = { ...(f.conta !== TODOS && { conta_id: f.conta }), ...(f.inicio && { inicio: f.inicio }), ...(f.fim && { fim: f.fim }) };
  const { data: saldo, reload: reloadSaldo } = useResource("/fin/lancamentos/saldo", paramsSaldo);
  const reload = useCallback(() => { reloadLista(); reloadSaldo(); reloadContas(); }, [reloadLista, reloadSaldo, reloadContas]);
  const alterado = Object.keys(PADRAO).some((k) => f[k] !== PADRAO[k]);
  useEffect(() => {
    if (alterado) localStorage.setItem(CHAVE_FILTROS, JSON.stringify(f));
    else localStorage.removeItem(CHAVE_FILTROS);
  }, [f, alterado]);
  useEffect(() => {
    if (contas && f.conta !== TODOS && !contas.some((c) => c.id === f.conta)) setF((x) => ({ ...x, conta: TODOS }));
  }, [contas, f.conta]);
  const limpar = () => {
    localStorage.removeItem(CHAVE_FILTROS);
    setF(PADRAO);
  };

  const lista = data || [];
  const fila = useFilaConciliar(data, conciliar, chaveFiltros);
  const visiveis = conciliar ? fila.visiveis : lista;
  // paginação: a lista filtrada inteira continua valendo para contagens, saldo, fila do Conciliar e ↑/↓ do painel;
  // só a tabela mostra a página. No Conciliar a página não volta para a 1ª quando uma linha sai da fila.
  const { pag, ref: refTabela } = usePaginacaoFila(visiveis, { chave: "fin.lancamentos", padrao: 50, reiniciar: `${chaveFiltros}|${conciliar}` });
  const naTela = pag.visiveis;
  const contasAplic = (contas || []).filter((c) => c.tipo === "aplicacao");
  // uma conta só escolhida: o cabeçalho do dia mostra o saldo dela no fim do dia e as linhas não repetem o nome da conta
  const mostrarSaldo = f.conta !== TODOS;
  const contaNome = mostrarSaldo ? (contas || []).find((c) => c.id === f.conta)?.nome : null;
  const comFiltro = filtrado(f);
  const pendentesLista = lista.filter((l) => !identificado(l)).length;

  // ---------- seleção múltipla ----------
  const [sel, setSel] = useState(() => new Set());
  const ultimoSel = useRef(null);
  useEffect(() => { setSel(new Set()); ultimoSel.current = null; }, [chaveFiltros, conciliar]);
  useEffect(() => {
    // tira da seleção o que sumiu da lista
    setSel((s) => {
      if (!s.size) return s;
      const ids = new Set(lista.map((l) => l.id));
      const n = new Set([...s].filter((id) => ids.has(id)));
      return n.size === s.size ? s : n;
    });
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps
  const visiveisRef = useRef(visiveis);
  visiveisRef.current = visiveis;
  const naTelaRef = useRef(naTela);
  naTelaRef.current = naTela;
  const onSelecionar = useCallback((l, e) => {
    const anterior = ultimoSel.current;
    ultimoSel.current = l.id;
    setSel((s) => {
      const n = new Set(s);
      const marcar = !s.has(l.id);
      const ids = naTelaRef.current.map((x) => x.id); // shift+clique vale dentro da página visível
      if (e?.shiftKey && anterior && ids.includes(anterior)) {
        // shift+clique: marca (ou desmarca) o intervalo inteiro
        const [a, b] = [ids.indexOf(anterior), ids.indexOf(l.id)].sort((x, y) => x - y);
        ids.slice(a, b + 1).forEach((id) => (marcar ? n.add(id) : n.delete(id)));
      } else if (marcar) n.add(l.id);
      else n.delete(l.id);
      return n;
    });
  }, []);
  const selIds = [...sel];
  const somaSel = lista.filter((l) => sel.has(l.id)).reduce((s, l) => s + l.valor, 0);
  // "marcar todos" vale para a página visível (a seleção feita em outras páginas é mantida)
  const todosMarcados = naTela.length > 0 && naTela.every((l) => sel.has(l.id));
  const marcarTela = (marcar) => setSel((s) => {
    const n = new Set(s);
    naTela.forEach((l) => (marcar ? n.add(l.id) : n.delete(l.id)));
    return n;
  });
  const [aplicandoLote, setAplicandoLote] = useState(false);
  const aplicarLote = async (categoria_id) => {
    setAplicandoLote(true);
    try {
      const r = await api("post", "/fin/lancamentos/categoria-lote", { ids: selIds, categoria_id, sobrescrever: true });
      const nome = (categorias || []).find((c) => c.id === categoria_id)?.nome || "Categoria";
      toast.success(`"${nome}" aplicada a ${r.aplicados} lançamento(s)`, r.ignorados ? { description: `${r.ignorados} não mudaram: ${r.motivo}` } : undefined);
      setSel(new Set());
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setAplicandoLote(false);
    }
  };

  // ---------- ações ----------
  const acao = async (fn) => {
    try { await fn(); reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  const onAplicar = useCallback((ids, conta_destino_id) => acao(async () => {
    const r = await api("post", "/fin/aplicacoes/confirmar", { ids, conta_destino_id });
    if (!r.confirmados) return toast.error("Não foi possível marcar como aplicação (lançamentos ligados a notas ou já marcados são ignorados)");
    toast.success(`${r.confirmados} aplicação(ões)/resgate(s) ligado(s) à conta de aplicações${r.ignorados ? ` · ${r.ignorados} ignorado(s)` : ""}`);
    setSel(new Set());
  }), [api, reload]); // eslint-disable-line react-hooks/exhaustive-deps
  const onDesfazer = useCallback((l) => acao(async () => {
    await api("delete", `/fin/lancamentos/${l.id}/transferencia`);
    toast.success("Aplicação desfeita");
  }), [api, reload]); // eslint-disable-line react-hooks/exhaustive-deps
  const onVincularDev = useCallback((l) => acao(async () => {
    await api("post", `/fin/devolucoes/${l.devolucao_sugerida.id}/vincular`, { lancamento_id: l.id });
    toast.success("Devolução conciliada com este crédito");
  }), [api, reload]); // eslint-disable-line react-hooks/exhaustive-deps

  // "aplicar aos iguais": pergunta depois de classificar
  const [pergunta, setPergunta] = useState(null);
  const [escolherIguais, setEscolherIguais] = useState(null);
  const lembrar = async (id) => {
    try {
      await api("post", `/fin/lancamentos/${id}/lembrar-categoria`);
      toast.success("Próximos extratos com a descrição idêntica receberão esta categoria");
    } catch (e) { toast.error(errMsg(e)); }
  };

  // ---------- painel lateral ----------
  const foto = useRef(null);
  const ultimaPos = useRef(0);
  let aberto = abertoId ? lista.find((l) => l.id === abertoId) || null : null;
  if (aberto) foto.current = aberto;
  else if (abertoId && foto.current?.id === abertoId) aberto = foto.current;
  const posicao = abertoId ? visiveis.findIndex((l) => l.id === abertoId) : -1;
  if (posicao >= 0) ultimaPos.current = posicao;
  const navegar = useCallback((d) => {
    const ids = visiveisRef.current.map((l) => l.id);
    if (!ids.length) return;
    setAbertoId((atual) => {
      const p = ids.indexOf(atual);
      const base = p >= 0 ? p : ultimaPos.current - (d > 0 ? 1 : 0);
      return ids[Math.max(0, Math.min(ids.length - 1, base + d))];
    });
  }, []);
  const abrir = useCallback((l) => setAbertoId(l.id), []);
  // o lançamento aberto (↑/↓ do painel ou link com lanc=<id>) pode estar em outra página: vai até ela e rola até a linha
  const pagRef = useRef(pag);
  pagRef.current = pag;
  useEffect(() => {
    if (!abertoId) return undefined;
    const k = visiveisRef.current.findIndex((l) => l.id === abertoId);
    if (k < 0) return undefined;
    const p = pagRef.current;
    const alvo = Math.floor(k / p.tamanho) + 1;
    if (alvo !== p.pagina) p.setPagina(alvo, false);
    const t = setTimeout(() => document.querySelector(`[data-testid="lanc-row-${abertoId}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 40);
    return () => clearTimeout(t);
  }, [abertoId, data == null]); // eslint-disable-line react-hooks/exhaustive-deps

  const onCategoria = useCallback(async (l, categoria_id) => {
    try {
      const r = await api("patch", `/fin/lancamentos/${l.id}`, { categoria_id });
      const nome = (categorias || []).find((c) => c.id === categoria_id)?.nome || "";
      const iguais = categoria_id ? r?.iguais || [] : [];
      if (iguais.length) {
        toast.success("Categoria salva neste lançamento", r?.transferencia ? { description: r.transferencia } : undefined);
        setPergunta({ id: l.id, categoria_id, categoria_nome: nome, descricao: l.descricao, iguais });
      } else {
        toast.success(categoria_id ? "Categoria salva neste lançamento" : "Categoria removida deste lançamento", {
          ...(r?.transferencia && { description: r.transferencia }),
          ...(categoria_id && { action: { label: "Lembrar sempre", onClick: () => lembrar(l.id) } }),
        });
      }
      // no modo Conciliar, o painel segue para o próximo da fila
      if (conciliar && categoria_id && abertoId === l.id) navegar(1);
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    }
  }, [api, categorias, conciliar, abertoId, navegar, reload]); // eslint-disable-line react-hooks/exhaustive-deps

  // Esc limpa a seleção (quando o painel não está aberto)
  useEffect(() => {
    const tecla = (e) => {
      if (e.key !== "Escape" || abertoId || ehCampo(e.target)) return;
      if (sel.size) setSel(new Set());
      else if (pergunta) setPergunta(null);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [abertoId, sel, pergunta]);

  const [manual, setManual] = useState(null);
  const [excluir, setExcluir] = useState(null);
  const [conferir, setConferir] = useState(false);
  const confirmarExclusao = () => acao(async () => {
    await api("delete", `/fin/lancamentos/${excluir.id}`);
    setExcluir(null);
    toast.success("Lançamento excluído");
  });
  const [exportando, setExportando] = useState(false);
  const exportar = async () => {
    setExportando(true);
    try {
      const p = { ...(f.conta !== TODOS && { conta_id: f.conta }), ...(f.inicio && { inicio: f.inicio }), ...(f.fim && { fim: f.fim }) };
      const blob = await api("get", "/fin/relatorio.zip", null, p, { responseType: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `movimentacao_bancaria_${f.inicio || "inicio"}_a_${f.fim || "hoje"}.zip`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Relatório gerado: planilha + XMLs das notas vinculadas (pasta por número da NF)");
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setExportando(false);
    }
  };

  // dias agrupados: só os da página; o cabeçalho de cada dia soma o dia inteiro (mesmo se ele continuar na outra página)
  const diaInteiro = useMemo(() => {
    const m = {};
    for (const l of visiveis) (m[l.data] ||= []).push(l);
    return m;
  }, [visiveis]);
  const dias = useMemo(() => {
    const out = [];
    for (const l of naTela) {
      const ult = out[out.length - 1];
      if (ult && ult.data === l.data) ult.itens.push(l);
      else out.push({ data: l.data, itens: [l] });
    }
    return out;
  }, [naTela]);
  const diaContinua = pag.inicio > 0 && naTela.length > 0 && visiveis[pag.inicio - 1]?.data === naTela[0].data;
  const comSelecao = podeEditar;
  const filaZerada = conciliar && data && fila.pendentes === 0 && !Object.keys(fila.saindo).length;

  let indice = 0;
  return (
    <div className={`transition-[padding] duration-500 ${aberto ? "2xl:pr-[540px]" : ""} ${sel.size ? "pb-28" : ""}`}>
      <FiltrosCompactos f={f} setF={setF} contas={contas} categorias={categorias} alterado={alterado} limpar={limpar} />
      {saldo && <SaldoConsolidado s={saldo} f={f} contaNome={contaNome} />}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <span className="text-sm text-neutro-500" data-testid="lanc-contagem">{lista.length} lançamento(s) na tela</span>
        <div className="flex flex-wrap gap-2">
          <Button variant={conciliar ? "default" : "outline"} size="sm" onClick={() => setConciliar(!conciliar)} aria-pressed={conciliar}
            title="Mostra só o que falta identificar; a linha resolvida sai da fila" data-testid="lanc-conciliar-btn">
            <CheckCheck className="h-4 w-4 mr-1" />Conciliar
            {data && pendentesLista > 0 && (
              <span key={pendentesLista} className={`ml-1.5 rounded-full px-1.5 text-[11px] font-bold tnum animate-in zoom-in-50 duration-300 ${conciliar ? "bg-white/20" : "bg-amber-100 text-amber-800"}`}>{pendentesLista}</span>
            )}
          </Button>
          <SoEdicao><Button size="sm" onClick={() => setManual({})} data-testid="lanc-novo-manual-btn"><Plus className="h-4 w-4 mr-1" />Novo lançamento</Button></SoEdicao>
          <Button variant="outline" size="sm" onClick={() => setConferir(true)} title="Garante que cada transferência entre contas esteja nas duas contas, sem duplicar" data-testid="lanc-conferir-transf-btn">
            <ArrowLeftRight className="h-4 w-4 mr-2 text-violet-700" />Conferir transferências
          </Button>
          <Button variant="outline" size="sm" onClick={exportar} disabled={exportando} data-testid="lanc-exportar-excel-btn">
            <FileSpreadsheet className="h-4 w-4 mr-2 text-brand-700" />{exportando ? "Gerando…" : "Relatório para contabilidade (Excel + XMLs + PDFs)"}
          </Button>
        </div>
      </div>
      {conciliar && data && !filaZerada && <BarraConciliar identificados={fila.identificados} total={fila.total} onSair={() => setConciliar(false)} />}
      <SugeridasBar sugeridas={lista.filter((l) => l.sugestao_aplicacao)} contasAplic={contasAplic} onConfirmar={onAplicar} />
      {data && visiveis.length > 0 && !filaZerada && <ComoLer />}

      {error && !data ? <EstadoErro erro={error} onTentar={reload} /> : !data ? <SkeletonLinhas n={8} colunas={4} /> : filaZerada ? (
        <FilaZerada total={fila.total} onSair={() => setConciliar(false)} />
      ) : visiveis.length === 0 ? (
        <EstadoVazio icone={SearchX} titulo="Nenhum lançamento encontrado" testid="lanc-vazio"
          texto={alterado ? "Nada com estes filtros. Tente outro período ou limpe os filtros." : "Importe o extrato do banco para os lançamentos aparecerem aqui."}
          acao={alterado ? <Button variant="outline" size="sm" onClick={limpar}>Limpar filtros</Button>
            : <SoEdicao><Button asChild size="sm"><Link href="/financeiro/importar"><FileUp className="h-4 w-4 mr-1" />Importar extrato</Link></Button></SoEdicao>} />
      ) : (
        <>
        <div ref={refTabela} className="scroll-mt-20 rounded-2xl border bg-white" data-testid="lancamentos-table" role="list">
          <div className={`hidden ${CLASSE_COLUNAS} lg:items-center rounded-t-2xl border-b border-neutro-300 bg-neutro-50 px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-neutro-500`}
            style={estiloColunas(comSelecao)}>
            {comSelecao && (
              <input type="checkbox" className="h-4 w-4 cursor-pointer accent-brand-600" checked={todosMarcados} aria-label="Marcar todos da tela"
                title={pag.paginas > 1 ? `Marcar os ${naTela.length} desta página` : "Marcar todos"}
                onChange={() => marcarTela(!todosMarcados)} data-testid="lanc-selecionar-todos" />
            )}
            <span className="hidden xl:block">Data</span>
            <Dica texto="O que o banco escreveu no extrato, a conta onde aconteceu, a situação (pendente ou identificado) e as notas ligadas.">
              <span className="cursor-help">Descrição · conta</span>
            </Dica>
            <Dica texto="Do que é este dinheiro (ex.: fornecedor, imposto, venda). Lançamento sem categoria fica pendente.">
              <span className="cursor-help">Categoria</span>
            </Dica>
            <Dica texto="Verde (+) entrou na conta; vermelho (−) saiu da conta." className="text-right">
              <span className="cursor-help">Valor</span>
            </Dica>
            <Dica texto="Saldo da conta bancária depois de cada lançamento, como no extrato do banco. Sempre o saldo real da conta, mesmo com filtros." className="text-right">
              <span className="cursor-help">Saldo após</span>
            </Dica>
            <span />
          </div>
          {dias.map((d, di) => (
            <section key={d.data} aria-label={dataBR(d.data)}>
              <CabecalhoDia data={d.data} itens={diaInteiro[d.data] || d.itens} saldoDia={mostrarSaldo ? saldo?.saldo_dia?.[d.data] : null} contaNome={contaNome}
                comFiltro={comFiltro} fixo={!conciliar} continuacao={di === 0 && diaContinua} />
              {d.itens.map((l, j) => {
                const i = indice++;
                const e = entrada(i, { passo: 25, limite: 16, de: "bottom-2" });
                return (
                  <div key={l.id} className={e.className} style={e.style}>
                    <LinhaLancamento l={l} ultimoDoDia={j === d.itens.length - 1} par={i % 2 === 1} mostrarConta={!mostrarSaldo}
                      categorias={categorias || []} contasAplic={contasAplic} comSelecao={comSelecao} selecionado={sel.has(l.id)} ativo={abertoId === l.id}
                      saindo={conciliar ? fila.saindo[l.id] : 0} onSelecionar={onSelecionar}
                      onCategoria={onCategoria} onAbrir={abrir} onAnexos={setAnexosDe} onAplicar={onAplicar} onDesfazer={onDesfazer} onVincularDev={onVincularDev}
                      onEditar={setManual} onExcluir={setExcluir} />
                  </div>
                );
              })}
            </section>
          ))}
        </div>
        <Paginacao pag={pag} rotulo={conciliar ? "na fila" : "lançamentos"} testid="lancamentos-paginacao" className="mt-3" />
        </>
      )}
      <p className="text-xs text-neutro-500 mt-2" data-testid="lanc-contagem">{lista.length} lançamento(s)</p>
      {lista.length >= LIMITE_API && (
        <p className="mt-1 text-xs font-medium text-amber-700" data-testid="lanc-limite-api">
          A consulta trouxe o máximo de {LIMITE_API.toLocaleString("pt-BR")} lançamentos: pode haver mais. Diminua o período ou use os filtros para ver todos.
        </p>
      )}

      {podeEditar && (
        <BarraLote ids={selIds} soma={somaSel} total={naTela.length} todosDaTela={todosMarcados} categorias={categorias || []} contasAplic={contasAplic} aplicando={aplicandoLote}
          onAplicar={aplicarLote} onAplicacao={(conta) => onAplicar(selIds, conta)} onTodos={() => marcarTela(true)} onLimpar={() => setSel(new Set())} />
      )}
      {podeEditar && pergunta && !sel.size && (
        <PerguntaIguais key={pergunta.id + pergunta.categoria_id} pedido={pergunta} onFechar={() => setPergunta(null)}
          onFeito={() => { setPergunta(null); reload(); }} onEscolher={() => { setEscolherIguais(pergunta); setPergunta(null); }} />
      )}
      {escolherIguais && <IguaisDialog pedido={escolherIguais} onClose={() => setEscolherIguais(null)} onDone={() => { setEscolherIguais(null); reload(); }} />}
      {aberto && (
        <PainelLancamento lanc={aberto} posicao={posicao} total={visiveis.length} categorias={categorias || []} contasAplic={contasAplic}
          onCategoria={onCategoria} onAplicar={onAplicar} onDesfazer={onDesfazer} onNavegar={navegar} onClose={() => setAbertoId(null)}
          onSaved={(r) => { if (r?.excluido) setAbertoId(null); reload(); }} onAnexos={reload} />
      )}
      {conferir && <ConferirTransferencias inicio={f.inicio} fim={f.fim} onClose={() => setConferir(false)} onFeito={() => { setConferir(false); reload(); }} />}
      {manual && (
        <ManualDialog lanc={manual.id ? manual : null} contas={contas} categorias={categorias}
          onClose={() => setManual(null)} onSaved={(outro) => { if (!outro) setManual(null); reload(); }} />
      )}
      {excluir && (
        <AlertDialog open onOpenChange={(o) => { if (!o) setExcluir(null); }}>
          <AlertDialogContent data-testid="manual-excluir-dialog">
            <AlertDialogHeader>
              <AlertDialogTitle>Excluir lançamento manual?</AlertDialogTitle>
              <AlertDialogDescription>"{excluir.descricao}" de {brl(excluir.valor)} será removido. Vínculos com notas, frete ou devolução deste lançamento também saem.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel data-testid="manual-excluir-cancelar">Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={confirmarExclusao} className="bg-red-600 hover:bg-red-700" data-testid="manual-excluir-confirmar">Excluir</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
      {anexosDe && <AnexosLancamentoDialog lanc={anexosDe} onClose={() => setAnexosDe(null)} onChange={reload} />}
    </div>
  );
}
