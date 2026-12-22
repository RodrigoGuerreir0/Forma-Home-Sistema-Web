import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, Boxes, Gauge, LayoutGrid, List, Plus, Search, SearchX } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SkeletonKpis, SkeletonLinhas } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/PageHeader";
import { PillSelect } from "@/components/PillSelect";
import { Contador } from "@/components/Contador";
import { BarraAlteracoes } from "@/components/BarraAlteracoes";
import { EstadoErro, EstadoVazio } from "@/components/Estado";
import { Paginacao, usePaginacao } from "@/components/Paginacao";
import { useApi, useResource, errMsg } from "@/lib/api";
import { brl } from "@/lib/format";
import { useEdicao, SoEdicao } from "@/lib/edicao";
import { GRUPOS, ORDENS, corpoInsumo, deExib, grupoDe, nivel, paraExib, qtdTexto, useLargura } from "./insumos/comum";
import { FilaReposicao } from "./insumos/FilaReposicao";
import { ListaInsumos } from "./insumos/ListaInsumos";
import { GavetaInsumo } from "./insumos/GavetaInsumo";
import { ConfirmarExclusao } from "./insumos/ConfirmarExclusao";

// continuam exportados daqui para quem já importava da tela
export { GRUPOS, embalagemTexto } from "./insumos/comum";

// filtro por nível ("baixo" = abaixo do mínimo; é o que o alerta do Dashboard manda em /insumos?filtro=baixo)
const NIVEL_DO_FILTRO = { baixo: "critico", atencao: "atencao", ok: "ok" };
const valido = (v) => v != null && v !== "" && Number.isFinite(Number(v)) && Number(v) >= 0;

function Kpi({ rotulo, children, cor = "text-neutro-900", onClick, ativo, testid }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag type={onClick ? "button" : undefined} onClick={onClick} data-testid={testid}
      className={`rounded-2xl border bg-card px-4 py-3 text-left transition-all duration-300 ${onClick ? "hover:-translate-y-0.5 hover:shadow-md" : ""} ${ativo ? "ring-2 ring-brand-300 border-brand-300" : ""}`}>
      <div className="text-[11px] font-semibold uppercase tracking-wider text-neutro-500">{rotulo}</div>
      <div className={`mt-0.5 text-xl font-extrabold tracking-tight ${cor}`}>{children}</div>
    </Tag>
  );
}

export default function Insumos() {
  const api = useApi();
  const podeEditar = useEdicao();
  const { data, error, reload } = useResource("/insumos");
  const sp = useSearchParams();
  // ?filtro=baixo|atencao|ok e ?abaixo=1 (alerta do Dashboard) abrem a lista já filtrada
  const filtroUrl = sp?.get("filtro") || (sp?.get("abaixo") === "1" ? "baixo" : "");
  const largo = useLargura(768);
  const [busca, setBusca] = useState("");
  const [grupo, setGrupo] = useState("producao");
  const [filtro, setFiltro] = useState("todos");
  const [ordem, setOrdem] = useState("nome");
  const [modoEscolhido, setModo] = useState("tabela");
  const modo = largo ? modoEscolhido : "cartoes"; // celular: sempre cartões
  const [gaveta, setGaveta] = useState({ aberto: false, insumo: null, chave: 0 });
  const [excluindo, setExcluindo] = useState(null);
  const [rascunho, setRascunho] = useState({}); // { id: mínimo digitado, na unidade exibida }
  const [salvando, setSalvando] = useState(false);
  const [tremer, setTremer] = useState(0);
  const buscaRef = useRef(null);
  const urlAplicada = useRef("");

  const todos = useMemo(() => data || [], [data]);

  // chegou pelo alerta do Dashboard (?filtro=baixo): já abre filtrado, no grupo que tem insumo crítico
  useEffect(() => {
    if (!data || filtroUrl === urlAplicada.current) return;
    urlAplicada.current = filtroUrl;
    if (!NIVEL_DO_FILTRO[filtroUrl]) return;
    setFiltro(filtroUrl);
    const alvo = NIVEL_DO_FILTRO[filtroUrl];
    const g = Object.keys(GRUPOS).find((x) => data.some((i) => grupoDe(i) === x && nivel(i) === alvo));
    if (g) setGrupo(g);
  }, [data, filtroUrl]);

  // "/" vai para a busca (fora de campos de texto)
  useEffect(() => {
    const f = (e) => {
      if (e.target?.closest?.("input, textarea, select, [contenteditable='true']")) return;
      if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); buscaRef.current?.focus(); }
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, []);

  // ---------- mínimos em rascunho (I4) ----------
  const mudancas = useMemo(() => todos
    .filter((i) => valido(rascunho[i.id]) && Math.abs(deExib(i, rascunho[i.id]) - i.estoque_minimo) > 1e-9)
    .map((i) => ({ i, novo: deExib(i, rascunho[i.id]) })), [todos, rascunho]);
  const mudados = useMemo(() => new Set(mudancas.map((m) => m.i.id)), [mudancas]);
  const minimoDe = useCallback((i) => (valido(rascunho[i.id]) ? deExib(i, rascunho[i.id]) : i.estoque_minimo), [rascunho]);
  const valorMin = useCallback((i) => rascunho[i.id] ?? paraExib(i, i.estoque_minimo), [rascunho]);
  const mudou = useCallback((i) => mudados.has(i.id), [mudados]);
  const mudarMin = useCallback((id, v) => setRascunho((r) => {
    const n = { ...r };
    if (v == null) delete n[id];
    else n[id] = v;
    return n;
  }), []);

  const salvarMinimos = useCallback(async () => {
    if (!podeEditar || !mudancas.length || salvando) return;
    setSalvando(true);
    const falhas = [];
    for (const { i, novo } of mudancas) {
      try {
        await api("put", `/insumos/${i.id}`, corpoInsumo(i, { estoque_minimo: novo }));
      } catch (e) {
        falhas.push({ i, msg: errMsg(e) });
      }
    }
    await reload();
    const ficam = new Set(falhas.map((x) => x.i.id));
    setRascunho((r) => Object.fromEntries(Object.entries(r).filter(([id]) => ficam.has(id))));
    setSalvando(false);
    const ok = mudancas.length - falhas.length;
    if (ok) toast.success(ok === 1 ? "Mínimo salvo" : `${ok} mínimos salvos`);
    if (falhas.length) {
      toast.error(`${falhas[0].i.nome}: ${falhas[0].msg}`);
      setTremer((t) => t + 1);
    }
  }, [api, podeEditar, mudancas, salvando, reload]);

  // ---------- gaveta (I3) ----------
  const abrir = useCallback((insumo) => setGaveta((g) => ({ aberto: true, insumo, chave: g.chave + 1 })), []);
  const fechar = useCallback(() => setGaveta((g) => ({ ...g, aberto: false })), []);
  // a gaveta mostra o insumo mais recente da lista (depois de salvar um mínimo, por exemplo)
  const insumoGaveta = gaveta.insumo?.id ? todos.find((i) => i.id === gaveta.insumo.id) || gaveta.insumo : gaveta.insumo;

  // ---------- lista ----------
  const doGrupo = (g) => todos.filter((i) => grupoDe(i) === g);
  const resumo = (g) => {
    const l = doGrupo(g);
    return {
      qtd: l.length, valor: l.reduce((s, i) => s + i.valor_estoque, 0),
      critico: l.filter((i) => nivel(i) === "critico").length, atencao: l.filter((i) => nivel(i) === "atencao").length,
    };
  };
  const r = resumo(grupo);
  const termo = busca.trim().toLowerCase();
  const doGrupoAtual = doGrupo(grupo);
  const lista = doGrupoAtual
    .filter((i) => !termo || i.nome.toLowerCase().includes(termo))
    .filter((i) => filtro === "todos" || nivel(i) === NIVEL_DO_FILTRO[filtro])
    .sort(ORDENS[ordem]);
  const pag = usePaginacao(lista, { chave: "insumos.lista", padrao: 25 });
  const { setPagina } = pag;
  // trocou de grupo, filtro, busca ou ordem: volta para a 1ª página
  useEffect(() => { setPagina(1); }, [grupo, filtro, termo, ordem, setPagina]);
  const topoLista = useRef(null);
  const irParaPagina = (p) => {
    setPagina(p);
    const el = topoLista.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const atencaoTotal = todos.filter((i) => nivel(i) === "atencao").length;
  const alternarFiltro = (f) => setFiltro((x) => (x === f ? "todos" : f));

  const opcoesGrupo = Object.entries(GRUPOS).map(([g, info]) => {
    const rg = resumo(g);
    return {
      valor: g,
      label: (
        <span className="inline-flex items-center gap-1.5">
          {info.curto}
          <span className="hidden sm:inline font-medium opacity-70 tnum">· {brl(rg.valor)}</span>
          {rg.critico > 0 && <span className="grid place-items-center h-4 min-w-4 px-1 rounded-full bg-red-500 text-[10px] font-bold text-white tnum" title={`${rg.critico} abaixo do mínimo`}>{rg.critico}</span>}
        </span>
      ),
    };
  });

  return (
    <div className="pb-24">
      <PageHeader title="Insumos" subtitle="Estoque de produção (entra no CMV) e de uso e consumo (despesa)">
        <SoEdicao>
          <Button onClick={() => abrir({ grupo })} data-testid="novo-insumo-btn"><Plus className="h-4 w-4 mr-1" />Novo insumo</Button>
        </SoEdicao>
      </PageHeader>

      {error && !data && <EstadoErro erro={error} onTentar={reload} />}
      {!data && !error && (
        <div className="space-y-4"><SkeletonKpis /><SkeletonLinhas n={6} colunas={5} /></div>
      )}

      {data && (
        <>
          {error && <div className="mb-4"><EstadoErro erro={error} onTentar={reload} compacto /></div>}

          <FilaReposicao insumos={todos} atencao={atencaoTotal} filtrando={filtro === "baixo"} onAbrir={abrir}
            onSoCriticos={() => {
              if (filtro === "baixo") return setFiltro("todos");
              setFiltro("baixo");
              const g = resumo(grupo).critico ? grupo : Object.keys(GRUPOS).find((x) => resumo(x).critico);
              if (g) setGrupo(g);
            }} />

          <PillSelect opcoes={opcoesGrupo} valor={grupo} onChange={setGrupo} rotulo="Tipo de estoque" testid="insumos-aba" className="mb-3 w-full sm:max-w-xl" />

          <div className="grid gap-3 grid-cols-2 lg:grid-cols-4 mb-4 animate-in fade-in slide-in-from-bottom-2 duration-500" data-testid="insumos-kpis">
            <Kpi rotulo="Valor em estoque" testid="kpi-valor"><Contador valor={r.valor} formato={brl} /></Kpi>
            <Kpi rotulo="Itens" testid="kpi-itens"><Contador valor={r.qtd} /></Kpi>
            <Kpi rotulo="Abaixo do mínimo" cor={r.critico ? "text-red-600" : "text-neutro-900"} testid="kpi-criticos"
              onClick={() => alternarFiltro("baixo")} ativo={filtro === "baixo"}><Contador valor={r.critico} /></Kpi>
            <Kpi rotulo="Em atenção" cor={r.atencao ? "text-amber-600" : "text-neutro-900"} testid="kpi-atencao"
              onClick={() => alternarFiltro("atencao")} ativo={filtro === "atencao"}><Contador valor={r.atencao} /></Kpi>
          </div>

          <div className="flex flex-col gap-2 mb-4 lg:flex-row lg:items-center">
            <div className="relative w-full lg:max-w-xs">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutro-400" />
              <Input ref={buscaRef} placeholder="Buscar insumo... ( / )" className="pl-9 bg-card" value={busca} onChange={(e) => setBusca(e.target.value)} data-testid="insumo-busca-input" />
            </div>
            <PillSelect tamanho="sm" rotulo="Filtrar por nível" testid="insumos-filtro" valor={filtro} onChange={setFiltro} className="w-full lg:w-[400px]"
              opcoes={[
                { valor: "todos", label: "Todos" },
                { valor: "baixo", label: "Críticos", icon: AlertTriangle, texto: "text-red-700" },
                { valor: "atencao", label: "Atenção", texto: "text-amber-800" },
                { valor: "ok", label: "OK", texto: "text-green-700" },
              ]} />
            <div className="flex items-center gap-2 lg:ml-auto">
              <span className="text-xs text-neutro-500 whitespace-nowrap">Ordenar</span>
              <PillSelect tamanho="sm" rotulo="Ordenar por" testid="insumos-ordem" valor={ordem} onChange={setOrdem} className="flex-1 lg:w-[300px]"
                opcoes={[{ valor: "nome", label: "Nome" }, { valor: "nivel", label: "% do mínimo", icon: Gauge }, { valor: "valor", label: "Valor" }]} />
              {largo && (
                <PillSelect tamanho="sm" rotulo="Modo de exibição" testid="insumos-modo" valor={modoEscolhido} onChange={setModo} className="w-[84px]"
                  opcoes={[{ valor: "tabela", label: <span className="sr-only">Tabela</span>, icon: List }, { valor: "cartoes", label: <span className="sr-only">Cartões</span>, icon: LayoutGrid }]} />
              )}
            </div>
          </div>

          {doGrupoAtual.length === 0 ? (
            <EstadoVazio icone={Boxes} testid="insumos-vazio"
              titulo={grupo === "uso_consumo" ? "Nenhum material de uso e consumo" : "Nenhum insumo de produção"}
              texto={podeEditar ? (grupo === "uso_consumo" ? "Cadastre um novo ou edite um insumo e mude o Tipo de estoque." : "Cadastre o primeiro insumo para acompanhar o estoque.") : undefined}
              acao={<SoEdicao><Button size="sm" onClick={() => abrir({ grupo })} data-testid="insumos-vazio-novo"><Plus className="h-4 w-4" />Novo insumo</Button></SoEdicao>} />
          ) : lista.length === 0 ? (
            <EstadoVazio compacto icone={SearchX} testid="insumos-nada-encontrado" titulo="Nenhum insumo encontrado"
              texto={filtro === "baixo" && !termo ? "Nenhum insumo abaixo do mínimo neste grupo." : "Mude a busca ou o filtro."}
              acao={<Button size="sm" variant="outline" onClick={() => { setBusca(""); setFiltro("todos"); }} data-testid="insumos-limpar-filtros">Limpar filtros</Button>} />
          ) : (
            <div ref={topoLista} className="scroll-mt-4">
              <ListaInsumos itens={pag.visiveis} modo={modo} cascata={`${grupo}-${filtro}-${ordem}-${modo}-${pag.pagina}`}
                minimoDe={minimoDe} valorMin={valorMin} mudou={mudou} onMudarMin={mudarMin} onAbrir={abrir} onExcluir={setExcluindo} />
              <Paginacao pag={{ ...pag, setPagina: irParaPagina }} rotulo="insumos" testid="insumos-paginacao" className="mt-3" />
            </div>
          )}
        </>
      )}

      <SoEdicao>
        <BarraAlteracoes n={mudancas.length} titulo="Mínimos que vão mudar" salvando={salvando} tremer={tremer} testid="barra-minimos"
          itens={mudancas.map(({ i, novo }) => ({ chave: i.id, rotulo: i.nome, de: qtdTexto(i, i.estoque_minimo), para: qtdTexto(i, novo), piora: nivel(i, novo) === "critico" && nivel(i) !== "critico" }))}
          onDesfazer={() => setRascunho({})} onSalvar={salvarMinimos} />
      </SoEdicao>

      <GavetaInsumo aberto={gaveta.aberto} insumo={insumoGaveta} chave={gaveta.chave} onFechar={fechar}
        onSalvo={() => { fechar(); reload(); }}
        onExcluir={(i) => { fechar(); setExcluindo(i); }} />
      {excluindo && <ConfirmarExclusao insumo={excluindo} onClose={() => setExcluindo(null)} onDone={() => { setExcluindo(null); reload(); }} />}
    </div>
  );
}
