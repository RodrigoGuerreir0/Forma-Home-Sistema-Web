import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCategorias } from "@/lib/categorias";
import { toast } from "sonner";
import { Upload, Plus, Search, AlertTriangle, CalendarClock, Receipt, Barcode, Inbox, Keyboard, PartyPopper } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PillSelect } from "@/components/PillSelect";
import { Contador } from "@/components/Contador";
import { EstadoErro, EstadoVazio } from "@/components/Estado";
import { SkeletonKpis, SkeletonLinhas } from "@/components/ui/skeleton";
import { useApi, useResource, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";
import { brl, dataBR } from "@/lib/format";
import { entrada } from "@/lib/movimento";
import { IncluirDialog, ImportarDialog, LancarDialog, SEM, descricaoBoleto } from "@/telas/financeiro/boletos/DialogosBoleto";
import { FichaBoleto } from "@/telas/financeiro/boletos/FichaBoleto";
import { EntradaBoletos } from "@/telas/financeiro/boletos/EntradaBoletos";
import { Paginacao, usePaginacao } from "@/components/Paginacao";
import { rolandoAoTopo } from "@/telas/financeiro/cartoes/util";

const FILTROS = [["pendente", "A lançar"], ["lancado", "Lançados"], ["ignorado", "Ignorados"], ["todos", "Todos"]];
const simples = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const ehCampo = (el) => el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);

function Resumo({ titulo, qtd, valor, icon: Icon, tom, i }) {
  const a = entrada(i);
  return (
    <div className={`rounded-2xl border bg-card p-4 min-w-0 ${a.className}`} style={a.style}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-neutro-500 uppercase tracking-wide leading-tight">{titulo}</span>
        <Icon className={`h-4 w-4 shrink-0 ${tom || "text-neutro-400"}`} />
      </div>
      <div className={`mt-2 text-xl font-semibold tnum ${tom === "text-red-600" && qtd ? "text-red-600" : "text-neutro-900"}`}>{valor != null ? <Contador valor={valor} formato={brl} /> : <Contador valor={qtd} />}</div>
      <div className="text-xs text-neutro-500">{valor != null ? `${qtd} boleto${qtd === 1 ? "" : "s"}` : "boletos"}</div>
    </div>
  );
}

// ---------- tela: caixa de entrada com triagem ----------
export default function Boletos() {
  const api = useApi();
  const podeEditar = useEdicao();
  const [filtro, setFiltro] = useState("pendente");
  const [busca, setBusca] = useState("");
  const [dialogo, setDialogo] = useState(null);
  const [foco, setFoco] = useState(null);
  const [escolhas, setEscolhas] = useState({}); // id do boleto -> categoria escolhida na ficha
  const [saindo, setSaindo] = useState(() => new Set());
  const [ocupado, setOcupado] = useState(null);
  const { data, error, reload } = useResource("/boletos", { status: filtro });
  const { data: categorias } = useCategorias();
  const fichas = useRef({});
  const ultimaTecla = useRef({ k: "", t: 0 });

  const nomesCat = useMemo(() => Object.fromEntries((categorias || []).map((c) => [c.id, c.nome])), [categorias]);
  const opcoesCat = useMemo(() => [[SEM, "Sem categoria"], ...(categorias || []).map((c) => [c.id, c.nome])], [categorias]);

  const itens = useMemo(() => {
    const ps = simples(busca).split(/\s+/).filter(Boolean);
    const xs = data?.itens || [];
    if (!ps.length) return xs;
    return xs.filter((b) => {
      const t = simples(`${b.beneficiario} ${b.beneficiario_cnpj} ${b.numero_nf} ${b.banco} ${b.valor.toFixed(2).replace(".", ",")}`);
      return ps.every((p) => t.includes(p));
    });
  }, [data, busca]);
  const visiveis = useMemo(() => itens.filter((b) => !saindo.has(b.id)), [itens, saindo]);
  // paginação: as fichas da página; foco, J/K e "próxima a lançar" andam dentro dela
  const listaRef = useRef(null);
  const pagBase = usePaginacao(itens, { chave: "fin.boletos", padrao: 25 });
  const pag = rolandoAoTopo(pagBase, listaRef);
  const naPagina = useMemo(() => pagBase.visiveis.filter((b) => !saindo.has(b.id)), [pagBase.visiveis, saindo]);

  // dados novos: as fichas que saíram já não estão na lista
  useEffect(() => { setSaindo(new Set()); }, [data]);
  // mantém o foco numa ficha que existe na página (a primeira a lançar, se nada estiver escolhido)
  useEffect(() => {
    if (!naPagina.length) { if (foco) setFoco(null); return; }
    if (!naPagina.some((b) => b.id === foco)) setFoco((naPagina.find((b) => b.status === "pendente") || naPagina[0]).id);
  }, [naPagina, foco]);
  useEffect(() => {
    if (foco) fichas.current[foco]?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, [foco]);

  const fechar = () => setDialogo(null);
  const salvo = () => { setDialogo(null); reload(); };

  /** Executa a ação, tira a ficha da caixa com animação e passa o foco para a próxima. */
  const resolver = useCallback(async (b, fn, msg, desfazer) => {
    setOcupado(b.id);
    try {
      await fn();
      if (filtro !== "todos") {
        const i = naPagina.findIndex((x) => x.id === b.id);
        const prox = naPagina.slice(i + 1).find((x) => x.status === "pendente") || naPagina.slice(0, Math.max(0, i)).reverse().find((x) => x.status === "pendente");
        setFoco(prox?.id || null);
        setSaindo((s) => new Set(s).add(b.id));
      }
      toast.success(msg, desfazer ? { action: { label: "Desfazer", onClick: async () => { try { await desfazer(); reload(); } catch (e) { toast.error(errMsg(e)); } } } } : undefined);
      setTimeout(() => reload(), 450);
    } catch (e) {
      toast.error(errMsg(e));
    }
    setOcupado(null);
  }, [filtro, naPagina, reload]);

  const restaurarApi = (b) => api("post", `/boletos/${b.id}/restaurar`);
  const lancar = useCallback((b, cat) => {
    if (!b.vencimento) { setDialogo({ tipo: "lancar", boleto: b, categoria: cat === SEM ? null : cat }); return; }
    const nome = b.beneficiario || b.banco || "Boleto";
    resolver(b, () => api("post", `/boletos/${b.id}/lancar`, { descricao: descricaoBoleto(b), fornecedor: nome, categoria_id: cat === SEM ? null : cat, vencimento: b.vencimento, valor: b.valor }),
      `Lançado no contas a pagar${cat !== SEM && nomesCat[cat] ? ` · ${nomesCat[cat]}` : ""}`);
  }, [api, resolver, nomesCat]);
  const jaPago = useCallback((b) => {
    if (b.sugestao?.tipo === "conta") return resolver(b, () => api("post", `/boletos/${b.id}/vincular`, { conta_pagar_id: b.sugestao.id }), "Boleto ligado à conta", () => restaurarApi(b));
    const motivo = b.sugestao?.tipo === "pago" ? `Pago em ${dataBR(b.sugestao.data)} (extrato)` : "Já pago";
    return resolver(b, () => api("post", `/boletos/${b.id}/ignorar`, { motivo }), "Marcado como já pago", () => restaurarApi(b));
  }, [api, resolver]); // eslint-disable-line react-hooks/exhaustive-deps
  const ignorar = useCallback((b) => resolver(b, () => api("post", `/boletos/${b.id}/ignorar`, {}), "Boleto ignorado", () => restaurarApi(b)), [api, resolver]); // eslint-disable-line react-hooks/exhaustive-deps
  const restaurar = (b) => resolver(b, () => restaurarApi(b), b.status === "ignorado" ? "Boleto voltou para 'A lançar'" : "Ligação desfeita");
  const catDe = (b) => escolhas[b.id] ?? b.categorias_sugeridas?.[0] ?? SEM;

  // atalhos: J/K andam entre as fichas; L lança, V já pago, I ignora (fora de campos de texto e janelas)
  useEffect(() => {
    const f = (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || ehCampo(e.target) || dialogo) return;
      if (document.querySelector("[role='dialog'], [role='alertdialog']")) return;
      const k = e.key.toLowerCase();
      const antes = ultimaTecla.current;
      ultimaTecla.current = { k, t: Date.now() };
      if (antes.k === "g" && Date.now() - antes.t < 1200) return; // "g"+letra é navegação global
      const i = naPagina.findIndex((b) => b.id === foco);
      if (k === "j" || k === "k") {
        e.preventDefault();
        const passo = k === "j" ? 1 : -1;
        const alvo = i + passo;
        // na ponta da página, J/K viram a página (próxima: a primeira ficha; anterior: a última)
        if (alvo >= naPagina.length && pagBase.pagina < pagBase.paginas) {
          const n = itens.slice(pagBase.inicio + pagBase.tamanho).find((x) => !saindo.has(x.id));
          pagBase.setPagina(pagBase.pagina + 1);
          setFoco(n?.id || null);
          return;
        }
        if (alvo < 0 && pagBase.pagina > 1) {
          const n = itens.slice(0, pagBase.inicio).reverse().find((x) => !saindo.has(x.id));
          pagBase.setPagina(pagBase.pagina - 1);
          setFoco(n?.id || null);
          return;
        }
        const n = naPagina[Math.max(0, Math.min(naPagina.length - 1, alvo))];
        if (n) setFoco(n.id);
        return;
      }
      const b = naPagina[i];
      if (!b || b.status !== "pendente" || !podeEditar || ocupado) return;
      if (k === "l") { e.preventDefault(); lancar(b, catDe(b)); }
      else if (k === "v") { e.preventDefault(); jaPago(b); }
      else if (k === "i") { e.preventDefault(); ignorar(b); }
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }); // de propósito sem dependências: sempre com o estado mais novo

  if (error && !data) return <EstadoErro erro={error} onTentar={reload} />;
  if (!data) return <div className="space-y-5"><SkeletonKpis /><SkeletonLinhas /></div>;
  const { resumo: r, contagem: c } = data;
  const pendentesVisiveis = visiveis.filter((b) => b.status === "pendente").length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <p className="text-sm text-neutro-500 max-w-3xl">
          Boletos emitidos contra o seu CNPJ. As parcelas das <b>NF-e recebidas</b> entram sozinhas; os demais boletos (serviços, aluguel etc.) entram
          quando você <b>importa a lista do DDA</b> do banco ou cola a linha digitável. Nada é lançado no contas a pagar sem você mandar.
        </p>
        {podeEditar && <div className="flex gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={() => setDialogo({ tipo: "incluir" })} data-testid="btn-incluir"><Plus className="h-4 w-4" />Incluir boleto</Button>
          <Button variant="outline" size="sm" onClick={() => setDialogo({ tipo: "importar" })} data-testid="btn-importar"><Upload className="h-4 w-4" />Importar DDA</Button>
        </div>}
      </div>

      <div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
        <Resumo i={0} titulo="A lançar" qtd={r.pendentes.qtd} valor={r.pendentes.valor} icon={Receipt} />
        <Resumo i={1} titulo="Vencidos sem lançar" qtd={r.vencidos.qtd} valor={r.vencidos.valor} icon={AlertTriangle} tom="text-red-600" />
        <Resumo i={2} titulo="Vencem em 7 dias" qtd={r.proximos_7.qtd} valor={r.proximos_7.valor} icon={CalendarClock} tom="text-amber-600" />
        <Resumo i={3} titulo="Sem linha digitável" qtd={r.sem_linha} icon={Barcode} />
      </div>

      {podeEditar && <EntradaBoletos onSalvo={reload} />}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <PillSelect opcoes={FILTROS.map(([v, t]) => ({ valor: v, label: `${t} ${c[v]}` }))} valor={filtro} onChange={(v) => { setFiltro(v); setFoco(null); }}
          rotulo="Situação dos boletos" testid="filtro" tamanho="sm" className="w-full sm:w-[440px]" />
        <div className="relative sm:w-72">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-neutro-400" />
          <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar beneficiário, CNPJ, NF, valor" className="pl-8" data-testid="busca-boletos" />
        </div>
      </div>

      {podeEditar && pendentesVisiveis > 0 && (
        <p className="hidden sm:flex items-center gap-2 text-xs text-neutro-500" data-testid="boletos-atalhos">
          <Keyboard className="h-3.5 w-3.5" />Atalhos: <kbd className="rounded bg-neutro-100 px-1.5 font-semibold">J</kbd>/<kbd className="rounded bg-neutro-100 px-1.5 font-semibold">K</kbd> anda entre as fichas ·
          <kbd className="rounded bg-neutro-100 px-1.5 font-semibold">L</kbd> lança · <kbd className="rounded bg-neutro-100 px-1.5 font-semibold">V</kbd> já pago · <kbd className="rounded bg-neutro-100 px-1.5 font-semibold">I</kbd> ignora
        </p>
      )}

      <div data-testid="tabela-boletos" key={filtro} ref={listaRef} className="scroll-mt-20">
        {visiveis.length === 0 ? (
          filtro === "pendente" && !busca
            ? <EstadoVazio icone={PartyPopper} titulo="Caixa de entrada zerada" texto="Nenhum boleto esperando. Os novos aparecem aqui quando chegam pela NF-e ou pelo DDA." testid="boletos-vazio" />
            : <EstadoVazio icone={Inbox} titulo="Nenhum boleto aqui" texto={busca ? "Nada com essa busca." : undefined} testid="boletos-vazio" />
        ) : pagBase.visiveis.map((b, i) => (
          <FichaBoleto key={b.id} ref={(el) => { fichas.current[b.id] = el; }} b={b} foco={foco === b.id} saindo={saindo.has(b.id)} ocupado={ocupado === b.id}
            categoria={escolhas[b.id]} nomesCat={nomesCat} opcoesCat={opcoesCat} anim={entrada(i, { passo: 35, limite: 12 })}
            onFocar={() => setFoco(b.id)} onCategoria={(v) => setEscolhas((x) => ({ ...x, [b.id]: v }))}
            onLancar={(cat) => lancar(b, cat)} onJaPago={() => jaPago(b)} onIgnorar={() => ignorar(b)} onRestaurar={() => restaurar(b)}
            onEditar={() => setDialogo({ tipo: "lancar", boleto: b, categoria: catDe(b) === SEM ? null : catDe(b) })} />
        ))}
        {visiveis.length > 0 && <Paginacao pag={pag} rotulo="boletos" testid="boletos-paginacao" className="mt-3" />}
      </div>

      {dialogo?.tipo === "lancar" && <LancarDialog boleto={dialogo.boleto} categorias={categorias} categoriaInicial={dialogo.categoria} onClose={fechar} onSaved={salvo} />}
      {dialogo?.tipo === "importar" && <ImportarDialog onClose={fechar} onSaved={salvo} />}
      {dialogo?.tipo === "incluir" && <IncluirDialog onClose={fechar} onSaved={salvo} />}
    </div>
  );
}
