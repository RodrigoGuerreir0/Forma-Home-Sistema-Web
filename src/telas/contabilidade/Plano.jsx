import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, ChevronRight, ChevronsDownUp, ChevronsUpDown, Paintbrush, RotateCcw, Search, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SelectBusca } from "@/components/ui/select-busca";
import { SkeletonCartoes } from "@/components/ui/skeleton";
import { EstadoErro, EstadoVazio } from "@/components/Estado";
import { BarraAlteracoes } from "@/components/BarraAlteracoes";
import { PillSelect } from "@/components/PillSelect";
import { useApi, useResource, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";
import { brl } from "@/lib/format";
import { entrada } from "@/lib/movimento";
import { montarArvore, visiveis, simples } from "./arvore";
import { Paginacao, usePaginacao } from "@/components/Paginacao";
import { digitando, useManterPagina, useTopoAoPaginar } from "./comum";

const SUGERIDA = "__sugerida";
const CLIENTES = "CLIENTES";

/** Selo da natureza da conta: D (devedora) ou C (credora). */
const SeloDC = ({ n }) => (
  <span title={n === "D" ? "Natureza devedora" : "Natureza credora"}
    className={`inline-grid place-items-center h-5 w-5 rounded-md text-[10px] font-bold ${n === "D" ? "bg-brand-100 text-brand-800" : "bg-argila-100 text-argila-800"}`}>{n}</span>
);

/** Ficha de uma categoria do financeiro. Com pincel na mão, clicar pinta; sem pincel, abre a escolha da conta. */
function Ficha({ cat, conta, mudou, pincel, podeEditar, opcoes, nomeConta, onPintar, onTrocar, i }) {
  const [aberto, setAberto] = useState(false);
  const e = entrada(i, { passo: 12, limite: 40, de: "nada" });
  const corpo = (
    <button type="button" data-testid={`plano-ficha-${cat.id}`} data-conta={conta}
      onClick={() => (pincel ? onPintar(cat) : setAberto(true))}
      title={pincel ? `Pintar com ${nomeConta(pincel === SUGERIDA ? cat.sugerida : pincel)}` : `${cat.nome}: ${nomeConta(conta)}`}
      className={`relative inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-left text-[13px] transition-[background-color,border-color,transform] duration-300 active:scale-[.97]
        ${mudou ? "border-argila-300 bg-argila-50 text-argila-900" : cat.personalizada && !mudou ? "border-brand-200 bg-brand-50/60 text-neutro-800" : "bg-card text-neutro-800 hover:border-neutro-300"}
        ${pincel ? "cursor-crosshair hover:border-brand-400 hover:bg-brand-50" : ""} zoom-in-95 ${e.className}`} style={e.style}>
      <span className="leading-tight">{cat.nome}</span>
      <span className="text-[10.5px] text-neutro-400 tnum whitespace-nowrap">{cat.lancamentos ? `${cat.lancamentos}×` : "sem uso"}</span>
      {mudou && (
        <span className="relative flex h-2 w-2" title="Alterado, ainda não salvo">
          <span className="absolute inline-flex h-full w-full rounded-full bg-argila-400 opacity-75 motion-safe:animate-ping" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-argila-500" />
        </span>
      )}
    </button>
  );
  if (pincel) return corpo;
  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger asChild>{corpo}</PopoverTrigger>
      <PopoverContent align="start" className="w-[min(26rem,calc(100vw-2rem))] space-y-3">
        <div>
          <p className="text-sm font-semibold text-neutro-900">{cat.nome}</p>
          <p className="text-xs text-neutro-500">{cat.lancamentos ? `${cat.lancamentos} lançamento(s) · ${brl(Math.abs(cat.valor))}` : "Sem lançamentos"} · sugerida: {nomeConta(cat.sugerida)}</p>
        </div>
        {podeEditar ? (
          <>
            <SelectBusca value={conta} onChange={(v) => { onTrocar(cat, v); setAberto(false); }} opcoes={opcoes} busca="Buscar conta contábil..." quebrar testid={`plano-conta-${cat.id}`} />
            {conta !== cat.sugerida && (
              <Button variant="ghost" size="sm" onClick={() => { onTrocar(cat, cat.sugerida); setAberto(false); }}><RotateCcw className="h-4 w-4" />Voltar para a conta sugerida</Button>
            )}
          </>
        ) : <p className="text-sm">Conta: <b>{nomeConta(conta)}</b></p>}
      </PopoverContent>
    </Popover>
  );
}

function PlanoArvore({ contas, usoPorConta, busca }) {
  const arv = useMemo(() => montarArvore(contas), [contas]);
  const [abertos, setAbertos] = useState(() => new Set(contas.filter((c) => arv.prof[c.codigo] === 0).map((c) => c.codigo)));
  const b = simples(busca.trim());
  const lista = visiveis(contas, arv, abertos, b ? (c) => simples(`${c.codigo} ${c.nome}`).includes(b) : null);
  const comFilhos = contas.filter((c) => arv.filhos[c.codigo]);
  const tudo = comFilhos.every((c) => abertos.has(c.codigo));
  const alternar = (cod) => { const s = new Set(abertos); if (s.has(cod)) s.delete(cod); else s.add(cod); setAbertos(s); };
  // pagina as linhas visíveis da árvore; abrir ou recolher um ramo não muda a página
  const pag = usePaginacao(lista, { chave: "contab.plano.contas", padrao: 50 });
  useManterPagina(pag, b);
  const topo = useTopoAoPaginar(pag.pagina);
  return (
    <div ref={topo} className="space-y-2 scroll-mt-20">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutro-500">
        <span className="inline-flex items-center gap-2"><SeloDC n="D" /> devedora <SeloDC n="C" /> credora</span>
        {!b && <Button variant="ghost" size="sm" onClick={() => setAbertos(tudo ? new Set() : new Set(comFilhos.map((c) => c.codigo)))} data-testid="plano-abrir-tudo">
          {tudo ? <ChevronsDownUp className="h-4 w-4" /> : <ChevronsUpDown className="h-4 w-4" />}{tudo ? "Recolher tudo" : "Abrir tudo"}
        </Button>}
      </div>
      <Card className="shadow-none overflow-hidden rounded-2xl">
        <table className="w-full text-sm" data-testid="plano-arvore">
          <thead><tr className="border-b bg-neutro-50 text-xs text-neutro-500"><th className="text-left font-medium px-4 py-2.5 w-32 hidden sm:table-cell">Código</th><th className="text-left font-medium px-3 py-2.5">Conta</th><th className="text-center font-medium px-3 py-2.5 w-20">Natureza</th><th className="text-center font-medium px-3 py-2.5 w-28 hidden sm:table-cell">Tipo</th></tr></thead>
          <tbody>
            {lista.length === 0 && <tr><td colSpan={4}><EstadoVazio compacto titulo="Nenhuma conta encontrada" /></td></tr>}
            {pag.visiveis.map((c) => {
              const prof = arv.prof[c.codigo];
              const tem = !!arv.filhos[c.codigo];
              const aberto = b ? true : abertos.has(c.codigo);
              const uso = usoPorConta[c.codigo] || 0;
              return (
                <tr key={c.codigo} className={`border-b animate-in fade-in slide-in-from-top-2 duration-300 ${prof === 0 ? "bg-neutro-100 font-semibold" : c.sintetica ? "font-medium bg-neutro-50/50" : ""}`} data-testid={`plano-conta-linha-${c.codigo}`}>
                  <td className="px-4 py-1.5 font-mono text-xs text-neutro-500 hidden sm:table-cell">{c.codigo}</td>
                  <td className="px-3 py-1.5" style={{ paddingLeft: `${8 + prof * 16}px` }}>
                    <span className="flex items-center gap-1">
                      {tem ? (
                        <button type="button" disabled={!!b} onClick={() => alternar(c.codigo)} aria-expanded={aberto} aria-label={aberto ? "Recolher" : "Abrir"}
                          className="grid place-items-center h-5 w-5 shrink-0 rounded hover:bg-neutro-200 disabled:opacity-50">
                          <ChevronRight className={`h-3.5 w-3.5 text-neutro-500 transition-transform duration-300 ${aberto ? "rotate-90" : ""}`} />
                        </button>
                      ) : <span className="w-5 shrink-0" />}
                      <span className="min-w-0">{c.nome}<span className="sm:hidden block font-mono text-[10.5px] font-normal text-neutro-400">{c.codigo}</span></span>
                      {uso > 0 && <span className="ml-1 rounded-full bg-neutro-100 px-1.5 text-[10px] font-medium text-neutro-500" title="Categorias do financeiro ligadas a esta conta">{uso} cat.</span>}
                    </span>
                  </td>
                  <td className="px-3 py-1.5 text-center"><SeloDC n={c.natureza} /></td>
                  <td className="px-3 py-1.5 text-center text-xs text-neutro-500 hidden sm:table-cell">{c.sintetica ? "Sintética" : "Analítica"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
      <Paginacao pag={pag} rotulo="contas" testid="plano-arvore-paginacao" />
    </div>
  );
}

/** Cartões das contas com as fichas das categorias, paginados por conta (cada cartão fica inteiro na página). */
function GruposPaginados({ grupos, busca, renderGrupo }) {
  const pag = usePaginacao(grupos, { chave: "contab.plano.grupos", padrao: 25 });
  useManterPagina(pag, busca); // pintar uma categoria pode criar ou esvaziar um cartão: a página fica onde está
  const topo = useTopoAoPaginar(pag.pagina);
  let ordem = 0;
  const proxima = () => ordem++;
  return (
    <div ref={topo} className="space-y-3 scroll-mt-20">
      <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3" data-testid="plano-grupos">
        {pag.visiveis.map((g) => renderGrupo(g, proxima))}
      </div>
      <Paginacao pag={pag} rotulo="contas" testid="plano-grupos-paginacao" />
    </div>
  );
}

export default function Plano() {
  const api = useApi();
  const podeEditar = useEdicao();
  const { data, error, reload } = useResource("/contabil/plano");
  const [busca, setBusca] = useState("");
  const [ver, setVer] = useState("categorias");
  const [rascunho, setRascunho] = useState({}); // categoria → conta escolhida (ainda não salva)
  const [pincel, setPincel] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const opcoes = useMemo(() => (data ? [[CLIENTES, "Clientes do canal (repasse do marketplace)"], ...data.contas.filter((c) => !c.sintetica).map((c) => [c.codigo, `${c.codigo} · ${c.nome}`])] : []), [data]);
  const nomes = useMemo(() => new Map(opcoes), [opcoes]);
  const nomeConta = useCallback((cod) => nomes.get(cod) || cod, [nomes]);

  // Esc larga o pincel
  useEffect(() => {
    if (!pincel) return;
    const f = (e) => { if (e.key === "Escape" && !digitando(e)) setPincel(null); };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [pincel]);

  const cats = data?.categorias || [];
  const contaDe = (c) => rascunho[c.id] ?? c.conta;
  const alterados = cats.filter((c) => rascunho[c.id] !== undefined && rascunho[c.id] !== c.conta);
  const trocar = (cat, conta) => setRascunho((r) => {
    const n = { ...r };
    if (conta === cat.conta) delete n[cat.id]; else n[cat.id] = conta;
    return n;
  });
  const pintar = (cat) => { if (podeEditar && pincel) trocar(cat, pincel === SUGERIDA ? cat.sugerida : pincel); };

  // salva um PUT por categoria, em sequência; se um falhar, para e mantém o resto no rascunho
  const salvar = async () => {
    if (salvando || !alterados.length) return;
    setSalvando(true);
    const salvos = [];
    for (const c of alterados) {
      const conta = rascunho[c.id];
      try {
        await api("put", `/contabil/mapa/${c.id}`, { conta: conta === c.sugerida ? null : conta });
        salvos.push(c.id);
      } catch (e) {
        toast.error(`${c.nome}: ${errMsg(e)}`);
        break;
      }
    }
    if (salvos.length) {
      await reload();
      setRascunho((r) => { const n = { ...r }; for (const id of salvos) delete n[id]; return n; });
      toast.success(salvos.length === 1 ? "Conta contábil atualizada" : `${salvos.length} categorias atualizadas`);
    }
    setSalvando(false);
  };

  if (error && !data) return <EstadoErro erro={error} onTentar={reload} />;
  if (!data) return <SkeletonCartoes n={6} />;

  const b = simples(busca.trim());
  const filtradas = cats.filter((c) => !b || simples(`${c.nome} ${contaDe(c)} ${nomeConta(contaDe(c))}`).includes(b));
  // fichas agrupadas pela conta contábil (a do rascunho, se mudou)
  const grupos = [...filtradas.reduce((m, c) => { const k = contaDe(c); m.set(k, [...(m.get(k) || []), c]); return m; }, new Map()).entries()]
    .sort(([a], [z]) => (a === CLIENTES ? -1 : z === CLIENTES ? 1 : a.localeCompare(z, "pt-BR", { numeric: true })));
  const natureza = new Map(data.contas.map((c) => [c.codigo, c.natureza]));
  const usoPorConta = cats.reduce((m, c) => { const k = contaDe(c); m[k] = (m[k] || 0) + 1; return m; }, {});

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <PillSelect rotulo="Ver" testid="plano-ver" valor={ver} onChange={setVer} className="w-full sm:w-80"
          opcoes={[{ valor: "categorias", label: "Categorias → contas" }, { valor: "plano", label: "Plano de contas" }]} />
        <div className="relative sm:w-72">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-neutro-400" />
          <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar" className="pl-8 pr-8" data-testid="plano-busca" />
          {busca && <button type="button" onClick={() => setBusca("")} className="absolute right-2 top-2.5 text-neutro-400 hover:text-neutro-700" aria-label="Limpar busca"><X className="h-4 w-4" /></button>}
        </div>
      </div>

      {ver === "categorias" ? (
        <>
          <p className="text-sm text-neutro-500">Cada categoria do Financeiro vira uma conta contábil. O sistema sugere a conta pelo nome da categoria{podeEditar ? "; troque se quiser" : ""}. Transferências e aplicações vão para "em trânsito" e se anulam quando as duas pontas existem.</p>

          {podeEditar && (
            <div className={`flex flex-wrap items-center gap-2 rounded-2xl border p-3 transition-colors duration-300 ${pincel ? "border-brand-300 bg-brand-50/60" : "bg-card"}`} data-testid="plano-pincel">
              <span className={`grid place-items-center h-8 w-8 rounded-xl transition-colors duration-300 ${pincel ? "bg-brand-600 text-white" : "bg-neutro-100 text-neutro-500"}`}><Paintbrush className="h-4 w-4" /></span>
              <span className="text-sm font-semibold text-neutro-800">Pincel</span>
              <div className="flex-1 min-w-[14rem] max-w-md">
                <SelectBusca value={pincel || ""} onChange={setPincel} opcoes={[[SUGERIDA, "↺ Conta sugerida pelo sistema"], ...opcoes]}
                  placeholder="Escolha a conta e clique nas categorias" busca="Buscar conta contábil..." quebrar testid="plano-pincel-conta" />
              </div>
              {pincel && <Button variant="ghost" size="sm" onClick={() => setPincel(null)} data-testid="plano-pincel-largar"><X className="h-4 w-4" />Largar (Esc)</Button>}
              <p className="w-full text-xs text-neutro-500">{pincel ? "Clique nas categorias para levá-las para esta conta. Nada é gravado até você salvar." : "Escolha uma conta e clique nas fichas; ou clique numa ficha para trocar só ela."}</p>
            </div>
          )}

          {alterados.length > 0 && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 animate-in fade-in slide-in-from-top-2 duration-300" data-testid="plano-aviso-passado">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
              <span>Trocar a conta muda também o DRE e o balancete de <b>períodos passados</b>: tudo é recalculado com o novo mapeamento.</span>
            </div>
          )}

          {grupos.length === 0 ? <EstadoVazio titulo="Nenhuma categoria encontrada" texto="Tente outro nome ou código de conta." /> : (
            <GruposPaginados grupos={grupos} busca={b} renderGrupo={([conta, lista], proxima) => (
                <section key={conta} className="min-w-0 rounded-2xl border bg-card p-3" data-testid={`plano-grupo-${conta}`}>
                  <div className="mb-2 flex items-center gap-2">
                    {natureza.get(conta) && <SeloDC n={natureza.get(conta)} />}
                    <span className="font-mono text-xs text-neutro-400">{conta === CLIENTES ? "" : conta}</span>
                    <span className="flex-1 min-w-0 truncate text-sm font-semibold text-neutro-900" title={nomeConta(conta)}>{conta === CLIENTES ? nomeConta(conta) : nomeConta(conta).replace(`${conta} · `, "")}</span>
                    <span className="text-[11px] text-neutro-400 tnum">{lista.length}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {lista.map((c) => (
                      <Ficha key={c.id} i={proxima()} cat={c} conta={contaDe(c)} mudou={rascunho[c.id] !== undefined && rascunho[c.id] !== c.conta}
                        pincel={podeEditar ? pincel : null} podeEditar={podeEditar} opcoes={opcoes} nomeConta={nomeConta} onPintar={pintar} onTrocar={trocar} />
                    ))}
                  </div>
                </section>
              )} />
          )}

          {podeEditar && (
            <BarraAlteracoes n={alterados.length} salvando={salvando} titulo="Categorias que mudam de conta" testid="plano-barra"
              itens={alterados.map((c) => ({ chave: c.id, rotulo: c.nome, de: c.conta === CLIENTES ? "Clientes" : c.conta, para: rascunho[c.id] === CLIENTES ? "Clientes" : rascunho[c.id] }))}
              onDesfazer={() => setRascunho({})} onSalvar={salvar} />
          )}
        </>
      ) : (
        <PlanoArvore contas={data.contas} usoPorConta={usoPorConta} busca={busca} />
      )}
    </div>
  );
}
