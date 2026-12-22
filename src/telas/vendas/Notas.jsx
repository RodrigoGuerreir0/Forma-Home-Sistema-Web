import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { FileDown, Search, Pencil, Check, AlertTriangle, X, Loader2, Inbox, CalendarDays } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SkeletonLinhas } from "@/components/ui/skeleton";
import { EstadoErro, EstadoVazio } from "@/components/Estado";
import { Contador } from "@/components/Contador";
import { Paginacao } from "@/components/Paginacao";
import { useApi, useResource, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";
import { brl, dataBR } from "@/lib/format";
import { entrada, MOLA } from "@/lib/movimento";
import { Periodo } from "./Periodo";
import { useFiltrosUrl } from "./useFiltrosUrl";
import { NotaLinha, fmtDoc } from "./NotaLinha";

const num = (v) => new Intl.NumberFormat("pt-BR").format(Number(v) || 0);
// notas por página: mesma chave/formato do <Paginacao> (fica guardado neste navegador)
const PADRAO = 25;
const LS_TAMANHO = "fh-pag:vendas.notas";
const lerTamanho = () => {
  try { const n = Number(localStorage.getItem(LS_TAMANHO)); return n >= 1 && n <= 1000 ? n : PADRAO; } catch { return PADRAO; }
};
// filtros que vão para a URL (o valor padrão fica de fora)
const EXTRAS = { tipo: "todos", situacao: "todos", canal: "todos", busca: "", uf: "", produto: "" };
const SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

function Canais() {
  const api = useApi();
  const podeEditar = useEdicao();
  const { data, error, reload } = useResource("/vendas/canais");
  const [edit, setEdit] = useState({});
  const ref = useRef(null);
  // veio do painel por "Nomear canais" (#canais): rola até aqui quando a lista chega
  useEffect(() => {
    if (data?.length && window.location.hash === "#canais") ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [data]);
  if (error) return <EstadoErro compacto erro={error} onTentar={reload} />;
  if (!data?.length) return null;
  const salvar = async (cnpj) => {
    try { await api("put", `/vendas/canais/${cnpj}`, { nome: edit[cnpj] ?? "" }); toast.success("Canal salvo"); setEdit((e) => { const x = { ...e }; delete x[cnpj]; return x; }); reload(); }
    catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <Card className="shadow-none scroll-mt-20" id="canais" ref={ref} data-testid="canais-nomes">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Canais de venda (intermediadores)</CardTitle>
        <p className="text-xs text-neutro-500">O canal é identificado pelo CNPJ do intermediador na nota. Shopee e Mercado Livre já são reconhecidos{podeEditar ? "; dê nome aos outros (ex.: TikTok Shop)" : ""}.</p>
      </CardHeader>
      <CardContent>
        <ul className="divide-y text-sm">
          {data.map((c) => (
            <li key={c.cnpj} className="flex flex-wrap sm:flex-nowrap items-center gap-x-3 gap-y-1 py-2">
              <span className="tnum text-xs text-neutro-500 w-full sm:w-40 shrink-0">{fmtDoc(c.cnpj)}</span>
              {c.cnpj in edit ? (
                <>
                  <Input value={edit[c.cnpj]} onChange={(e) => setEdit({ ...edit, [c.cnpj]: e.target.value })} className="h-8 max-w-xs" autoFocus onKeyDown={(e) => e.key === "Enter" && salvar(c.cnpj)} />
                  <Button size="icon" className="h-8 w-8" onClick={() => salvar(c.cnpj)}><Check className="h-4 w-4" /></Button>
                </>
              ) : (
                <>
                  <span className={`flex-1 ${c.nome ? "font-medium" : "text-amber-700"}`}>{c.nome || "Sem nome"}</span>
                  {podeEditar && <Button size="sm" variant="ghost" className="h-8" onClick={() => setEdit({ ...edit, [c.cnpj]: c.nome })}><Pencil className="h-3.5 w-3.5" />Nomear</Button>}
                </>
              )}
              <span className="text-xs text-neutro-500 w-20 text-right">{num(c.notas)} notas</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function DefinirCanal({ params, canais, total, onFeito }) {
  const api = useApi();
  const [canal, setCanal] = useState("");
  const [salvando, setSalvando] = useState(false);
  const ref = useRef(null);
  const opcoes = (canais || []).filter((c) => c.nome);
  // chegou aqui pelo "Resolver": mostra a caixa na tela
  useEffect(() => { ref.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, []);
  const aplicar = async () => {
    setSalvando(true);
    try {
      const r = await api("put", "/vendas/canal-lote", { filtro: { ...params, canal: "direta" }, canal_cnpj: canal });
      toast.success(`${num(r.alteradas)} nota(s) atualizada(s)`);
      onFeito();
    } catch (e) { toast.error(errMsg(e)); }
    setSalvando(false);
  };
  return (
    <div ref={ref} className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 flex flex-wrap items-center gap-3 animate-in fade-in zoom-in-95 duration-300" data-testid="definir-canal">
      <span className="flex-1 min-w-[240px]">
        Estas {num(total)} nota(s) não informam o intermediador (marketplace). Se você sabe de onde vieram, defina o canal de todas as notas deste filtro:
      </span>
      <Select value={canal} onValueChange={setCanal}>
        <SelectTrigger className="w-48 bg-card" data-testid="definir-canal-escolha"><SelectValue placeholder="Escolha o canal" /></SelectTrigger>
        <SelectContent>{opcoes.map((c) => <SelectItem key={c.cnpj} value={c.cnpj}>{c.nome}</SelectItem>)}</SelectContent>
      </Select>
      <Button size="sm" onClick={aplicar} disabled={!canal || salvando} data-testid="definir-canal-aplicar">{salvando ? "Salvando..." : "Aplicar"}</Button>
    </div>
  );
}

/** Chips de filtro com a contagem de cada um. */
function Chips({ opcoes, valor, onChange, testid, rotulo }) {
  return (
    <div role="radiogroup" aria-label={rotulo} className="flex flex-wrap gap-1.5" data-testid={testid}>
      {opcoes.map(([v, t, n]) => {
        const ativo = valor === v;
        return (
          <button key={v} type="button" role="radio" aria-checked={ativo} onClick={() => onChange(v)} data-testid={`${testid}-${v}`}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold transition-all duration-300 active:scale-95
              ${ativo ? "border-lateral bg-lateral text-white shadow-sm" : "bg-card text-neutro-600 hover:border-neutro-300 hover:text-neutro-900"}`}
            style={{ transitionTimingFunction: MOLA }}>
            {t}
            {n != null && (
              <span className={`rounded-full px-1.5 text-xs tnum ${ativo ? "bg-white/20 text-white" : "bg-neutro-100 text-neutro-500"}`}><Contador valor={n} formato={num} /></span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function FiltroAtivo({ rotulo, valor, onTirar, testid }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-brand-200 bg-brand-50 py-1 pl-3 pr-1 text-xs text-brand-900 animate-in fade-in zoom-in-95 duration-300" data-testid={testid}>
      <span className="text-brand-700">{rotulo}:</span><b className="truncate max-w-[220px]" title={valor}>{valor}</b>
      <button type="button" onClick={onTirar} className="grid h-5 w-5 place-items-center rounded-full hover:bg-brand-100" aria-label={`Tirar filtro ${rotulo}`}><X className="h-3 w-3" /></button>
    </span>
  );
}

export default function Notas() {
  const podeEditar = useEdicao();
  const [f, mudar] = useFiltrosUrl(EXTRAS);
  const [busca, setBusca] = useState(f.busca);
  useEffect(() => { const t = setTimeout(() => mudar({ busca }), 400); return () => clearTimeout(t); }, [busca, mudar]);
  const { data: canais, reload: reloadCanais } = useResource("/vendas/canais");
  const params = {
    inicio: f.inicio, fim: f.fim,
    ...(f.tipo !== "todos" && { tipo: f.tipo }), ...(f.situacao !== "todos" && { situacao: f.situacao }), ...(f.canal !== "todos" && { canal: f.canal }),
    ...(f.busca.trim() && { busca: f.busca.trim() }), ...(f.uf && { uf: f.uf }), ...(f.produto && { produto: f.produto }),
  };
  const set = (k) => (v) => mudar({ [k]: v });

  // paginação no servidor: a API recebe limite/offset e devolve o total do filtro
  const [tamanho, setTam] = useState(PADRAO);
  const [pagina, setPagina] = useState(1);
  useEffect(() => { setTam(lerTamanho()); }, []);
  // filtro mudou: volta para a 1ª página já neste render (não pede à API a página antiga do filtro novo)
  const chaveFiltro = JSON.stringify(params);
  const [filtroAnterior, setFiltroAnterior] = useState(chaveFiltro);
  if (filtroAnterior !== chaveFiltro) { setFiltroAnterior(chaveFiltro); setPagina(1); }
  const offset = (pagina - 1) * tamanho;
  const { data, error, reload } = useResource("/vendas/notas", { ...params, limite: tamanho, offset });
  // contagens dos chips, totais por dia e "sem canal" só vêm na 1ª página: guarda a última que chegou
  const resumo = useRef(null);
  if (data && data.offset === 0) resumo.current = data;
  const extras = resumo.current || {};
  const todas = data?.notas || [];
  const total = data?.total || 0;
  const paginas = Math.max(1, Math.ceil(total / tamanho));
  useEffect(() => { if (data && pagina > paginas) setPagina(paginas); }, [data, pagina, paginas]);
  const trocandoPagina = !!data && (data.offset !== offset || data.limite !== tamanho);
  const setTamanho = (n) => {
    const v = Math.min(1000, Math.max(1, Math.round(Number(n) || PADRAO)));
    setTam(v); setPagina(1);
    try { localStorage.setItem(LS_TAMANHO, String(v)); } catch { /* sem localStorage */ }
  };
  // trocou de página: se o topo da lista saiu da tela, rola suavemente até ele
  const topo = useRef(null);
  const irPara = (p) => {
    setPagina(p); setAberta(null);
    const el = topo.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const pag = { total, pagina: Math.min(pagina, paginas), paginas, tamanho, setPagina: irPara, setTamanho };

  // uma nota aberta por vez (caixa de entrada); Esc fecha
  const [aberta, setAberta] = useState(null);
  useEffect(() => {
    if (!aberta) return;
    const t = (e) => { if (e.key === "Escape" && !e.target.closest?.("input, textarea, [role=dialog]")) setAberta(null); };
    window.addEventListener("keydown", t);
    return () => window.removeEventListener("keydown", t);
  }, [aberta]);

  // agrupa por dia (as notas vêm da mais recente para a mais antiga)
  const grupos = [];
  for (const x of todas) {
    const g = grupos[grupos.length - 1];
    if (g && g.data === x.data_emissao) g.notas.push(x); else grupos.push({ data: x.data_emissao, notas: [x] });
  }
  const infoDia = new Map((extras.dias || []).map((d) => [d.data, d]));
  const c = extras.contagens;
  const exportar = `/api/vendas/exportar.zip?${new URLSearchParams(params).toString()}`;
  let k = 0; // índice para a cascata de entrada

  return (
    <div className="space-y-4">
      <Periodo valor={{ inicio: f.inicio, fim: f.fim }} onChange={(v) => mudar(v)} fixo />

      {/* alerta de notas sem canal: sempre à vista enquanto houver */}
      {extras.sem_canal > 0 && f.canal !== "direta" && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900 animate-in fade-in slide-in-from-top-2 duration-300" data-testid="alerta-sem-canal">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          <span className="flex-1 min-w-[200px]"><b className="tnum">{num(extras.sem_canal)}</b> nota(s) de venda ou devolução sem canal neste período.</span>
          <Button size="sm" variant="outline" className="border-amber-300 bg-white text-amber-900 hover:bg-amber-100" onClick={() => mudar({ canal: "direta" })} data-testid="resolver-sem-canal">
            {podeEditar ? "Resolver" : "Ver quais são"}
          </Button>
        </div>
      )}

      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Chips testid="filtro-tipo" rotulo="Tipo de nota" valor={f.tipo} onChange={set("tipo")}
            opcoes={[["todos", "Todas", c?.todos], ["venda", "Vendas", c?.venda], ["devolucao", "Devoluções", c?.devolucao], ["outra", "Outras", c?.outra]]} />
          <span className="hidden sm:block h-5 w-px bg-neutro-200" />
          <Chips testid="filtro-situacao" rotulo="Situação" valor={f.situacao} onChange={set("situacao")}
            opcoes={[["todos", "Todas", null], ["autorizada", "Autorizadas", c?.autorizada], ["cancelada", "Canceladas", c?.cancelada]]} />
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <Select value={f.canal} onValueChange={set("canal")}>
            <SelectTrigger className="w-full sm:w-52" data-testid="filtro-canal"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os canais</SelectItem>
              {(canais || []).map((x) => <SelectItem key={x.cnpj} value={x.cnpj}>{x.nome || fmtDoc(x.cnpj)}</SelectItem>)}
              <SelectItem value="direta">Sem marketplace</SelectItem>
            </SelectContent>
          </Select>
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-neutro-400" />
            <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Cliente, nº da nota, pedido, CPF" className="pl-8" data-testid="busca-vendas" />
          </div>
          <Button asChild variant="outline" className="sm:ml-auto" title="Baixa um .zip com a planilha Excel e os XMLs do filtro atual" data-testid="vendas-exportar">
            <a href={exportar}><FileDown className="h-4 w-4" />Exportar notas</a>
          </Button>
        </div>
        {(f.uf || f.produto || f.inicio === f.fim) && (
          <div className="flex flex-wrap gap-2">
            {f.inicio === f.fim && <FiltroAtivo rotulo="Dia" valor={dataBR(f.inicio)} testid="filtro-ativo-dia"
              onTirar={() => { const d = new Date(f.inicio + "T12:00:00"); mudar({ inicio: `${f.inicio.slice(0, 8)}01`, fim: new Date(d.getFullYear(), d.getMonth() + 1, 0).toLocaleDateString("sv-SE") }); }} />}
            {f.uf && <FiltroAtivo rotulo="Estado" valor={f.uf === "??" ? "sem UF" : f.uf} onTirar={() => mudar({ uf: "" })} testid="filtro-ativo-uf" />}
            {f.produto && <FiltroAtivo rotulo="Produto" valor={f.produto} onTirar={() => mudar({ produto: "" })} testid="filtro-ativo-produto" />}
          </div>
        )}
      </div>

      {f.canal === "direta" && data?.total > 0 && (podeEditar
        ? <DefinirCanal params={params} canais={canais} total={data.total} onFeito={() => { if (pagina === 1) reload(); else setPagina(1); reloadCanais(); }} />
        : <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900" data-testid="sem-canal-so-ver">Estas notas não informam o intermediador. Quem pode editar a aba consegue definir o canal delas.</p>
      )}

      {error && !data ? <EstadoErro erro={error} onTentar={reload} /> : !data ? <SkeletonLinhas n={8} colunas={5} /> : (
        <Card ref={topo} className="shadow-none min-w-0 overflow-hidden scroll-mt-20">
          <CardContent className="p-0">
            {error && <div className="p-3"><EstadoErro compacto erro={error} onTentar={reload} /></div>}
            {!data.total ? (
              <EstadoVazio icone={Inbox} titulo={f.canal === "direta" ? "Nenhuma nota sem canal neste filtro" : "Nenhuma nota no filtro"}
                texto="Mude o período ou tire algum filtro." testid="notas-vazio"
                acao={(f.tipo !== "todos" || f.situacao !== "todos" || f.canal !== "todos" || f.busca || f.uf || f.produto) && (
                  <Button variant="outline" size="sm" onClick={() => { setBusca(""); mudar({ ...EXTRAS }); }} data-testid="notas-limpar-filtros">Tirar os filtros</Button>
                )} />
            ) : (
              <>
                <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 px-4 py-2.5 border-b text-sm text-neutro-600">
                  <span data-testid="notas-contagem" className="inline-flex items-center gap-2">
                    <span><Contador valor={data.total} formato={num} /> nota(s)</span>
                    {trocandoPagina && <Loader2 className="h-3.5 w-3.5 animate-spin text-neutro-400" aria-label="Carregando a página" data-testid="notas-carregando-pagina" />}
                  </span>
                  <span>Total autorizado: <b className="tnum text-neutro-900"><Contador valor={data.valor} formato={brl} /></b></span>
                </div>
                <div data-testid="tabela-vendas">
                  {grupos.map((g) => {
                    const d = infoDia.get(g.data);
                    const sem = SEMANA[new Date(g.data + "T12:00:00").getDay()];
                    return (
                      <section key={g.data} data-testid={`dia-notas-${g.data}`}>
                        <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-0.5 border-b bg-neutro-50 px-4 py-2 text-xs">
                          <span className="inline-flex items-center gap-2">
                            <b className="text-neutro-900 text-sm">{dataBR(g.data)}</b>
                            <span className="text-neutro-500">{sem}</span>
                            {f.inicio !== f.fim && (
                              <button type="button" onClick={() => mudar({ inicio: g.data, fim: g.data })} title="Ver só este dia"
                                className="grid h-6 w-6 place-items-center rounded-md text-neutro-400 hover:bg-neutro-200 hover:text-neutro-800"><CalendarDays className="h-3.5 w-3.5" /></button>
                            )}
                          </span>
                          {d && (
                            <span className="text-neutro-500 tnum">
                              {num(d.qtd)} nota(s){d.vendas ? <> · vendas <b className="text-neutro-800">{brl(d.vendas)}</b></> : ""}{d.devolucoes ? <> · devoluções <b className="text-red-700">−{brl(d.devolucoes)}</b></> : ""}
                            </span>
                          )}
                        </header>
                        <ul>
                          {g.notas.map((x) => {
                            const e = entrada(k++, { passo: 25, limite: 15 });
                            return (
                              <NotaLinha key={x.id} x={x} aberta={aberta === x.id} onAlternar={() => setAberta((a) => (a === x.id ? null : x.id))}
                                className={`${e.className} border-b last:border-0`} style={e.style} />
                            );
                          })}
                        </ul>
                      </section>
                    );
                  })}
                </div>
                <div className="px-3 pb-3">
                  <Paginacao pag={pag} rotulo="notas" testid="notas-paginacao" />
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      <Canais />
    </div>
  );
}
