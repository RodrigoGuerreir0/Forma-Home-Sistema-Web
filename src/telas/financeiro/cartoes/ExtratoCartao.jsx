import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCategorias } from "@/lib/categorias";
import { Upload, FileSpreadsheet, History, Trash2, Loader2, Plus, Paintbrush, ListChecks, CreditCard, CheckCircle2 } from "lucide-react";
import { BarrasMensais, BarrasHorizontais, Legenda, COR } from "@/components/graficos";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { DateField } from "@/components/DateField";
import { Contador } from "@/components/Contador";
import { BarraAlteracoes } from "@/components/BarraAlteracoes";
import { EstadoErro, EstadoVazio } from "@/components/Estado";
import { SkeletonKpis, SkeletonLinhas } from "@/components/ui/skeleton";
import { useApi, useResource, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";
import { brl, dataBR, hojeISO } from "@/lib/format";
import { entrada } from "@/lib/movimento";
import { Paginacao, usePaginacao } from "@/components/Paginacao";
import { mesBR, rolandoAoTopo } from "@/telas/financeiro/cartoes/util";
import { faturaDaData, ImportarCartaoDialog } from "@/telas/financeiro/cartoes/ImportarCartao";
import { AnexosDialog, ImportacoesDialog, ManualDialog, NotasDialog } from "@/telas/financeiro/cartoes/DialogosCartao";
import { CabecalhoLista, LinhaCompra, catSalva } from "@/telas/financeiro/cartoes/LinhaCompra";
import { LinhaTempoFaturas, TODAS } from "@/telas/financeiro/cartoes/LinhaTempoFaturas";
import { ClassificarSequencia } from "@/telas/financeiro/cartoes/ClassificarSequencia";
import { PincelCategoria } from "@/telas/financeiro/cartoes/PincelCategoria";
import { PAG, SEM, maisUsadas } from "@/telas/financeiro/cartoes/categoriasUso";

const MESES_LONGOS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const nomeMesLongo = (c) => (c && c !== "sem" ? `${MESES_LONGOS[Number(c.slice(5, 7)) - 1]} ${c.slice(0, 4)}` : "sem fatura");

const somaV = (xs) => Math.round(xs.reduce((s, x) => s + x, 0) * 100) / 100;
const vencimentoDe = (cartao, mes) => {
  const [a, m] = mes.split("-").map(Number);
  const ult = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return `${mes}-${String(Math.min(cartao.dia_vencimento, ult)).padStart(2, "0")}`;
};
const somarMes = (mes, n) => { const [a, m] = mes.split("-").map(Number); return new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 7); };

function resumir(lista) {
  const compras = lista.filter((i) => !i.pagamento && i.valor < 0);
  const creditos = lista.filter((i) => !i.pagamento && i.valor > 0);
  const c = -somaV(compras.map((i) => i.valor));
  const e = somaV(creditos.map((i) => i.valor));
  return {
    compras: c, creditos: e, total: Math.round((c - e) * 100) / 100, pagamentos: somaV(lista.filter((i) => i.pagamento).map((i) => i.valor)),
    n: compras.length + creditos.length, semCat: compras.concat(creditos).filter((i) => !i.categoria_id).length,
    semComp: compras.filter((i) => !i.anexos_qtd && !i.docs_fiscais.length).length,
  };
}

const Kpi = ({ titulo, children, sub, cor = "text-neutro-900", destaque, acao, anim }) => (
  <div className={`rounded-xl border px-4 py-3 ${destaque ? "bg-lateral border-lateral text-white" : "bg-card"} ${anim?.className || ""}`} style={anim?.style}>
    <div className={`text-[11px] font-semibold uppercase tracking-wide ${destaque ? "text-neutro-300" : "text-neutro-500"}`}>{titulo}</div>
    <div className={`mt-1 text-xl font-semibold tnum ${destaque ? "text-white" : cor}`}>{children}</div>
    {sub && <div className={`text-xs mt-0.5 ${destaque ? "text-neutro-300" : "text-neutro-500"}`}>{sub}</div>}
    {acao}
  </div>
);

const STATUS = {
  aberta: ["Fatura aberta", "bg-brand-50 text-brand-800 border-brand-200"],
  fechada: ["Fechada", "bg-neutro-100 text-neutro-700 border-neutro-200"],
  futura: ["A vencer (parcelas)", "bg-amber-50 text-amber-800 border-amber-200"],
};

export function ExtratoCartao({ cartao }) {
  const api = useApi();
  const podeEditar = useEdicao();
  const { data, error, reload } = useResource(`/fin/cartoes/${cartao.id}/extrato`);
  const { data: categorias } = useCategorias();
  const [f, setF] = useState({ fatura: null, inicio: "", fim: "" }); // fatura null = automática (a atual)
  const [importar, setImportar] = useState(false);
  const [historico, setHistorico] = useState(false);
  const [manual, setManual] = useState(false);
  const [anexosDe, setAnexosDe] = useState(null);
  const [notasDe, setNotasDe] = useState(null);
  const [exportando, setExportando] = useState(false);
  const [marcadas, setMarcadas] = useState(() => new Set());
  const [excluirLinhas, setExcluirLinhas] = useState(null);
  const [fila, setFila] = useState(null); // classificar em sequência
  // pincel de categoria
  const [pincel, setPincel] = useState(null); // null = desligado; senão a categoria do pincel
  const [rascunho, setRascunho] = useState({}); // id da linha -> categoria pintada
  const [salvandoPincel, setSalvandoPincel] = useState(false);
  const [tremer, setTremer] = useState(0);
  const pintura = useRef(null);

  const todos = useMemo(() => data?.itens || [], [data]);
  const atual = faturaDaData(cartao, hojeISO());

  // por mês da fatura (todas as linhas, para o gráfico e a linha do tempo)
  const meses = useMemo(() => {
    const g = {};
    for (const i of todos) (g[i.fatura || "sem"] ||= []).push(i);
    return Object.keys(g).filter((k) => k !== "sem").sort().map((mes) => {
      const r = resumir(g[mes]);
      return { mes, valor: Math.max(0, r.total), futuro: mes > atual, status: mes === atual ? "aberta" : mes < atual ? "fechada" : "futura", semCat: r.semCat, detalhe: [["Compras", r.compras], ...(r.creditos ? [["Estornos/créditos", -r.creditos]] : [])], r };
    });
  }, [todos, atual]);
  const faturaSel = f.fatura ?? (meses.some((m) => m.mes === atual) ? atual : meses.filter((m) => !m.futuro).slice(-1)[0]?.mes || TODAS);

  const itens = useMemo(() => todos.filter((i) => (faturaSel === TODAS || i.fatura === faturaSel) && (!f.inicio || i.data >= f.inicio) && (!f.fim || i.data <= f.fim)), [todos, faturaSel, f.inicio, f.fim]);
  const params = useMemo(() => ({ ...(faturaSel !== TODAS ? { fatura: faturaSel } : {}), ...(f.inicio ? { inicio: f.inicio } : {}), ...(f.fim ? { fim: f.fim } : {}) }), [faturaSel, f.inicio, f.fim]);
  // grupos por fatura: totais com o mês inteiro; linhas só as da página visível
  const gruposTodos = useMemo(() => {
    const g = {};
    for (const i of itens) (g[i.fatura || "sem"] ||= []).push(i);
    return Object.keys(g).sort().map((mes) => ({ mes, linhas: g[mes], r: resumir(g[mes]), status: mes === atual ? "aberta" : mes < atual ? "fechada" : "futura" }));
  }, [itens, atual]);
  const ordenados = useMemo(() => gruposTodos.flatMap((g) => g.linhas), [gruposTodos]);
  const listaRef = useRef(null);
  const pagBase = usePaginacao(ordenados, { chave: "fin.cartao.compras", padrao: 50 });
  const pag = rolandoAoTopo(pagBase, listaRef);
  const grupos = useMemo(() => {
    const vis = new Set(pagBase.visiveis.map((l) => l.id));
    return gruposTodos.map((g) => ({ ...g, visiveis: g.linhas.filter((l) => vis.has(l.id)) })).filter((g) => g.visiveis.length);
  }, [gruposTodos, pagBase.visiveis]);

  const resumoFiltro = resumir(itens);
  const mesAtual = meses.find((x) => x.mes === atual);
  const proxima = meses.find((x) => x.mes === somarMes(atual, 1));
  const fechados = meses.filter((x) => x.mes < atual).slice(-6);
  const media = fechados.length ? fechados.reduce((s, x) => s + x.valor, 0) / fechados.length : 0;
  const porCategoria = useMemo(() => {
    const g = {};
    for (const i of itens) if (!i.pagamento) g[i.categoria_nome || "Sem categoria"] = (g[i.categoria_nome || "Sem categoria"] || 0) - i.valor;
    const lista = Object.entries(g).map(([nome, valor]) => ({ nome, valor: Math.round(valor * 100) / 100 })).filter((x) => Math.abs(x.valor) >= 0.01).sort((a, b) => b.valor - a.valor);
    if (lista.length <= 7) return lista;
    const resto = lista.slice(6);
    return [...lista.slice(0, 6), { nome: `Outras (${resto.length})`, valor: Math.round(resto.reduce((s, x) => s + x.valor, 0) * 100) / 100 }];
  }, [itens]);
  const opcoes = useMemo(() => [[SEM, "Sem categoria"], [PAG, "Pagamento da fatura (não é despesa)"], ...(categorias || []).map((c) => [c.id, c.nome])], [categorias]);
  const atalhos = useMemo(() => maisUsadas(todos, categorias, 8), [todos, categorias]);
  const nomeCat = useCallback((id) => opcoes.find(([v]) => v === id)?.[1] || "Sem categoria", [opcoes]);
  const filaSemCat = useMemo(() => itens.filter((i) => !i.pagamento && !i.categoria_id).sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0)), [itens]);

  const marcar = (id) => setMarcadas((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const marcarGrupo = (linhas) => setMarcadas((s) => {
    const n = new Set(s);
    const todasG = linhas.every((l) => n.has(l.id));
    for (const l of linhas) todasG ? n.delete(l.id) : n.add(l.id);
    return n;
  });
  const excluirAgora = async (todasParcelas = false) => {
    try {
      let n = 0;
      for (const l of excluirLinhas) n += (await api("delete", `/fin/cartoes/extrato/${l.id}`, null, todasParcelas ? { compra: 1 } : undefined)).excluidos || 0;
      toast.success(`${n} linha(s) excluída(s)`);
      setMarcadas(new Set()); setExcluirLinhas(null); reload();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  const gravarCategoria = useCallback((l, v) => (v === PAG
    ? api("put", `/fin/cartoes/extrato/${l.id}`, { pagamento: true })
    : api("put", `/fin/cartoes/extrato/${l.id}`, { categoria_id: v === SEM ? null : v, ...(l.pagamento ? { pagamento: false } : {}) })), [api]);
  const mudarCategoria = async (l, v) => {
    try { await gravarCategoria(l, v); reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  const exportar = async (tipo) => {
    setExportando(true);
    try {
      const qs = new URLSearchParams(params).toString();
      const res = await fetch(`/api/fin/cartoes/${cartao.id}/extrato/exportar.${tipo}${qs ? `?${qs}` : ""}`);
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).detail || "Falha ao gerar o arquivo");
      const blob = await res.blob();
      const nome = decodeURIComponent((res.headers.get("content-disposition") || "").match(/filename\*=UTF-8''([^;]+)/)?.[1] || `extrato-cartao.${tipo}`);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = nome;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setExportando(false);
    }
  };
  const selecionarMes = (mes) => setF((x) => ({ ...x, fatura: mes || TODAS }));
  const filtrando = faturaSel !== TODAS || f.inicio || f.fim;

  // ---------- pincel ----------
  const porId = useMemo(() => Object.fromEntries(todos.map((l) => [l.id, l])), [todos]);
  const nRascunho = Object.keys(rascunho).length;
  const pintar = useCallback((id, inicio) => {
    const l = porId[id];
    if (!l || pincel == null || !podeEditar) return;
    if (inicio) pintura.current = { apagar: rascunho[id] != null && rascunho[id] === pincel };
    if (!pintura.current) return;
    const { apagar } = pintura.current;
    setRascunho((r) => {
      if (apagar || catSalva(l) === pincel) {
        if (!(id in r)) return r;
        const n = { ...r };
        delete n[id];
        return n;
      }
      return r[id] === pincel ? r : { ...r, [id]: pincel };
    });
  }, [porId, pincel, rascunho, podeEditar]);
  // arrastar pintando (mouse e dedo): acha a linha debaixo do ponteiro
  useEffect(() => {
    if (pincel == null) return;
    const mover = (e) => {
      if (!pintura.current) return;
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest?.("[data-lanc]");
      if (el) pintar(el.getAttribute("data-lanc"), false);
    };
    const soltar = () => { pintura.current = null; };
    window.addEventListener("pointermove", mover);
    window.addEventListener("pointerup", soltar);
    window.addEventListener("pointercancel", soltar);
    return () => { window.removeEventListener("pointermove", mover); window.removeEventListener("pointerup", soltar); window.removeEventListener("pointercancel", soltar); };
  }, [pincel, pintar]);
  const ligarPincel = () => setPincel(atalhos[0]?.id || SEM);
  const desligarPincel = () => {
    if (nRascunho) { setTremer((t) => t + 1); toast.warning("Salve ou desfaça as compras pintadas antes de desligar o pincel."); return; }
    setPincel(null);
  };
  const salvarPincel = useCallback(async () => {
    const ids = Object.keys(rascunho);
    if (!ids.length || salvandoPincel) return;
    setSalvandoPincel(true);
    const falhas = {};
    let ok = 0;
    for (let k = 0; k < ids.length; k += 6) {
      await Promise.all(ids.slice(k, k + 6).map(async (id) => {
        const l = porId[id];
        if (!l) return;
        try { await gravarCategoria(l, rascunho[id]); ok++; } catch (e) { falhas[id] = rascunho[id]; if (Object.keys(falhas).length === 1) toast.error(`${l.descricao}: ${errMsg(e)}`); }
      }));
    }
    if (ok) toast.success(`${ok} compra(s) classificada(s)`);
    setRascunho(falhas);
    await reload();
    setSalvandoPincel(false);
  }, [rascunho, salvandoPincel, porId, gravarCategoria, reload]);
  const itensBarra = useMemo(() => Object.entries(rascunho).map(([id, cat]) => {
    const l = porId[id];
    return { chave: id, rotulo: l ? `${dataBR(l.data)} · ${l.descricao}` : id, de: l ? nomeCat(catSalva(l)) : "", para: nomeCat(cat), piora: cat === SEM };
  }), [rascunho, porId, nomeCat]);

  const linha = (l, i) => (
    <LinhaCompra key={l.id} l={l} opcoes={opcoes} marcada={marcadas.has(l.id)} onMarcar={() => marcar(l.id)} onCategoria={(v) => mudarCategoria(l, v)}
      onAnexos={() => setAnexosDe(l)} onNotas={() => setNotasDe(l)} onExcluir={() => setExcluirLinhas([l])}
      pincel={pincel != null} rascunho={rascunho[l.id]} onPintar={pintar} anim={entrada(i, { passo: 25, limite: 16 })} />
  );

  if (error && !data) return <EstadoErro erro={error} onTentar={reload} />;

  return (
    <div className="space-y-5" data-testid="extrato-cartao">
      {/* ações */}
      <div className="flex flex-wrap items-center gap-2">
        {podeEditar && <Button onClick={() => setImportar(true)} data-testid="extrato-cartao-importar"><Upload className="h-4 w-4 mr-1.5" />Importar extrato (OFX/CSV)</Button>}
        {podeEditar && <Button variant="outline" onClick={() => setManual(true)} data-testid="extrato-cartao-manual"><Plus className="h-4 w-4 mr-1.5" />Novo lançamento manual</Button>}
        <Button variant="outline" onClick={() => setHistorico(true)} title={podeEditar ? "Excluir ou mover uma importação inteira" : "Ver as importações deste cartão"} data-testid="extrato-cartao-importacoes"><History className="h-4 w-4 mr-1.5" />Importações</Button>
        <Button variant="outline" className="sm:ml-auto" onClick={() => exportar("zip")} disabled={exportando || !itens.length} data-testid="extrato-cartao-exportar" title="Excel + XMLs das notas + comprovantes, do que está filtrado na tela">
          {exportando ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <FileSpreadsheet className="h-4 w-4 mr-1.5 text-brand-700" />}Exportar para contabilidade
        </Button>
      </div>

      {!data && <><SkeletonKpis /><SkeletonLinhas /></>}

      {/* indicadores */}
      {data && todos.length > 0 && (
        <div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
          <Kpi destaque titulo={`Fatura atual · ${mesBR(atual)}`} sub={`vence ${dataBR(vencimentoDe(cartao, atual))} · fecha dia ${cartao.dia_fechamento}`} anim={entrada(0)}>
            <Contador valor={mesAtual?.valor || 0} formato={brl} />
          </Kpi>
          <Kpi titulo={`Próxima fatura · ${mesBR(somarMes(atual, 1))}`} sub={proxima ? `${proxima.r.n} lançamento(s) já previstos` : "nada previsto ainda"} anim={entrada(1)}>
            <Contador valor={proxima?.valor || 0} formato={brl} />
          </Kpi>
          <Kpi titulo="Média mensal" sub={fechados.length ? `últimas ${fechados.length} fatura(s) fechada(s)` : "sem faturas fechadas"} anim={entrada(2)}>
            <Contador valor={media} formato={brl} />
          </Kpi>
          <Kpi titulo="Pendências" cor={resumoFiltro.semCat ? "text-amber-700" : "text-green-700"} anim={entrada(3)}
            sub={`${resumoFiltro.semComp} compra(s) sem comprovante/nota${filtrando ? " · no filtro" : ""}`}>
            {resumoFiltro.semCat ? <><Contador valor={resumoFiltro.semCat} /> sem categoria</> : <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-5 w-5 animate-in zoom-in-50 duration-500" />Tudo classificado</span>}
          </Kpi>
        </div>
      )}

      {/* gráficos */}
      {data && todos.length > 0 && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
          <Card className="shadow-none p-4">
            <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
              <div>
                <h3 className="text-sm font-semibold text-neutro-900">Gastos por fatura</h3>
                <p className="text-xs text-neutro-500">Compras − estornos, pelo mês de vencimento. Clique numa barra para ver só aquele mês.</p>
              </div>
              <Legenda itens={[["Fechadas e atual", COR.saidas], ["A vencer (parcelas futuras)", `${COR.saidas}66`]]} />
            </div>
            <BarrasMensais meses={meses} selecionado={faturaSel !== TODAS ? faturaSel : null} onSelecionar={selecionarMes} testid="cartao-grafico-meses" rotuloSerie="Total da fatura" />
          </Card>
          <Card className="shadow-none p-4">
            <h3 className="text-sm font-semibold text-neutro-900">Onde o cartão foi usado</h3>
            <p className="text-xs text-neutro-500 mb-3">{faturaSel !== TODAS ? `Fatura ${mesBR(faturaSel)}` : filtrando ? "Período filtrado" : "Todas as faturas"} · por categoria</p>
            <BarrasHorizontais itens={porCategoria} cor={COR.saidas} vazio="Sem compras no filtro." testid="cartao-grafico-categorias" />
          </Card>
        </div>
      )}

      {/* faturas em linha do tempo + filtros */}
      {data && todos.length > 0 && (
        <div className="space-y-3">
          <LinhaTempoFaturas meses={meses} valor={faturaSel} atual={atual} onChange={selecionarMes} />
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1.5 w-[calc(50%-0.375rem)] sm:w-40"><Label className="text-xs text-neutro-600">Compras de</Label><DateField value={f.inicio} onChange={(v) => setF({ ...f, inicio: v })} testid="extrato-cartao-inicio" /></div>
            <div className="space-y-1.5 w-[calc(50%-0.375rem)] sm:w-40"><Label className="text-xs text-neutro-600">até</Label><DateField value={f.fim} onChange={(v) => setF({ ...f, fim: v })} testid="extrato-cartao-fim" /></div>
            {(f.fatura != null || f.inicio || f.fim) && <Button variant="ghost" size="sm" onClick={() => setF({ fatura: null, inicio: "", fim: "" })} data-testid="extrato-cartao-limpar">Limpar filtros</Button>}
            <div className="ml-auto flex flex-wrap items-center gap-2">
              {podeEditar && marcadas.size > 0 && <Button variant="outline" size="sm" className="text-red-700 border-red-200 animate-in fade-in zoom-in-95" onClick={() => setExcluirLinhas(todos.filter((i) => marcadas.has(i.id)))} data-testid="extrato-cartao-excluir-marcadas"><Trash2 className="h-4 w-4 mr-1.5" />Excluir selecionadas ({marcadas.size})</Button>}
              {podeEditar && (
                <Button variant="outline" size="sm" onClick={() => setFila(filaSemCat)} disabled={!filaSemCat.length || pincel != null} data-testid="extrato-cartao-classificar"
                  title="Uma compra por vez, com teclas 1–9 para as categorias mais usadas">
                  <ListChecks className="h-4 w-4 mr-1.5" />Classificar em sequência{filaSemCat.length > 0 && <span className="ml-1 rounded-full bg-amber-100 px-1.5 text-[11px] font-bold text-amber-800 tnum">{filaSemCat.length}</span>}
                </Button>
              )}
              {podeEditar && (
                <Button variant={pincel != null ? "default" : "outline"} size="sm" onClick={() => (pincel != null ? desligarPincel() : ligarPincel())} aria-pressed={pincel != null} data-testid="extrato-cartao-pincel">
                  <Paintbrush className="h-4 w-4 mr-1.5" />Pincel
                </Button>
              )}
            </div>
          </div>
          {podeEditar && pincel != null && <PincelCategoria valor={pincel} onChange={setPincel} atalhos={atalhos} opcoes={opcoes} onFechar={desligarPincel} />}
        </div>
      )}

      {/* lista */}
      {data && itens.length === 0 && (
        <Card className="shadow-none">
          <EstadoVazio icone={CreditCard} titulo={filtrando && todos.length ? "Nada neste filtro" : "Nenhum lançamento neste cartão ainda"}
            texto={podeEditar && !todos.length ? "Use Importar extrato (OFX/CSV) ou Novo lançamento manual." : undefined}
            acao={filtrando && todos.length ? <Button variant="outline" size="sm" onClick={() => setF({ fatura: TODAS, inicio: "", fim: "" })}>Ver todas as faturas</Button> : undefined} />
        </Card>
      )}
      <div className="space-y-4 scroll-mt-20" key={`${faturaSel}|${f.inicio}|${f.fim}`} ref={listaRef}>
        {grupos.map((g) => {
          const [rotSt, corSt] = STATUS[g.status];
          const todasG = g.visiveis.every((l) => marcadas.has(l.id));
          const parcial = g.visiveis.length < g.linhas.length;
          const rotMarcar = parcial ? `Marcar as ${g.visiveis.length} deste mês que estão na tela` : "Selecionar todas deste mês";
          return (
            <Card key={g.mes} className="shadow-none overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-500" data-testid={`cartao-mes-${g.mes}`}>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 border-b bg-neutro-50/70">
                {podeEditar && <input type="checkbox" className="h-4 w-4 accent-brand-700" checked={todasG} onChange={() => marcarGrupo(g.visiveis)} title={rotMarcar} aria-label={rotMarcar} />}
                <span className="text-[15px] font-semibold text-neutro-900 capitalize">Fatura {nomeMesLongo(g.mes)}</span>
                <Badge variant="outline" className={`px-2 py-0 text-[11px] ${corSt}`}>{rotSt}</Badge>
                {g.mes !== "sem" && <span className="text-xs text-neutro-500">vence {dataBR(vencimentoDe(cartao, g.mes))}</span>}
                <span className="ml-auto flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutro-500">
                  <span>{g.r.n} lançamento(s){parcial && <span className="text-neutro-400"> · {g.visiveis.length} nesta página</span>}</span>
                  {g.r.semCat > 0 && <span className="text-amber-700">{g.r.semCat} sem categoria</span>}
                  {g.r.creditos > 0 && <span className="text-green-700 tnum">estornos {brl(g.r.creditos)}</span>}
                  <span className="text-base font-semibold text-neutro-900"><Contador valor={g.r.total} formato={brl} /></span>
                </span>
              </div>
              <CabecalhoLista />
              <div>{g.visiveis.map(linha)}</div>
              <div className="flex flex-wrap justify-end gap-x-6 gap-y-1 border-t bg-neutro-50/60 px-4 py-2 text-xs text-neutro-600">
                <span>Compras <b className="tnum text-neutro-900">{brl(g.r.compras)}</b></span>
                {g.r.creditos > 0 && <span>Estornos/créditos <b className="tnum text-green-700">{brl(g.r.creditos)}</b></span>}
                {g.r.pagamentos > 0 && <span>Pagamentos no extrato <b className="tnum">{brl(g.r.pagamentos)}</b></span>}
                <span>Total da fatura <b className="tnum text-neutro-900">{brl(g.r.total)}</b></span>
              </div>
            </Card>
          );
        })}
        <Paginacao pag={pag} rotulo="lançamentos" testid="extrato-cartao-paginacao" />
      </div>

      {podeEditar && (
        <BarraAlteracoes n={nRascunho} itens={itensBarra} titulo="Categorias que vão mudar" salvando={salvandoPincel} tremer={tremer}
          onDesfazer={() => setRascunho({})} onSalvar={salvarPincel} rotuloSalvar="Salvar categorias" testid="barra-pincel" />
      )}

      {excluirLinhas && (
        <AlertDialog open onOpenChange={() => setExcluirLinhas(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Excluir {excluirLinhas.length === 1 ? "esta linha" : `${excluirLinhas.length} linhas`} do cartão?</AlertDialogTitle>
              <AlertDialogDescription>{excluirLinhas.length === 1 ? `${dataBR(excluirLinhas[0].data)} · ${excluirLinhas[0].descricao} · ${brl(excluirLinhas[0].valor)}. ` : ""}Os comprovantes anexados e as notas ligadas também saem. Não dá para desfazer (mas você pode importar o arquivo de novo).</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              {excluirLinhas.length === 1 && excluirLinhas[0].compra_id && (
                <AlertDialogAction onClick={() => excluirAgora(true)} className="bg-red-700 hover:bg-red-800" data-testid="cartao-excluir-todas-parcelas">Excluir todas as parcelas</AlertDialogAction>
              )}
              <AlertDialogAction onClick={() => excluirAgora(false)} className="bg-red-600 hover:bg-red-700" data-testid="cartao-excluir-confirmar">{excluirLinhas.length === 1 && excluirLinhas[0].compra_id ? "Só esta parcela" : "Sim, excluir"}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
      {fila && <ClassificarSequencia fila={fila} todos={todos} categorias={categorias} onClose={(alterou) => { setFila(null); if (alterou) reload(); }} />}
      {manual && <ManualDialog cartao={cartao} categorias={categorias} onClose={() => setManual(false)} onDone={() => { setManual(false); reload(); }} />}
      {importar && <ImportarCartaoDialog cartao={cartao} onClose={() => setImportar(false)} onDone={() => { setImportar(false); reload(); }} />}
      {historico && <ImportacoesDialog cartaoId={cartao.id} onClose={() => setHistorico(false)} onChange={reload} />}
      {anexosDe && <AnexosDialog l={anexosDe} onClose={() => setAnexosDe(null)} onChange={reload} />}
      {notasDe && <NotasDialog l={notasDe} onClose={() => setNotasDe(null)} onDone={() => { setNotasDe(null); reload(); }} />}
    </div>
  );
}
