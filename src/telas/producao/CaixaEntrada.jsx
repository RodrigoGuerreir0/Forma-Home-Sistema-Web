import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Inbox, X, Sparkles } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { SelectBusca } from "@/components/ui/select-busca";
import { Paginacao, TAMANHOS } from "@/components/Paginacao";
import { useApi, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";
import { useSessao } from "@/lib/sessao";
import { entrada } from "@/lib/movimento";
import { num, Bolinha, hexDe, corMaisProxima, useTopoAoPaginar, usePaginacaoFixa } from "./comum";
import { palpite, quando, simples } from "./impressoras-util";

/** Filamento que mais pesou na impressão (é ele que dá a cor do vaso). */
const filamentoPrincipal = (imp) => [...(imp.filamentos || [])].sort((a, b) => (b.gramas || 0) - (a.gramas || 0))[0];

/** Cor sugerida: a da API (regra ou filamento) ou, se não veio, a cadastrada mais parecida com o filamento. */
function corSugerida(imp, cores) {
  if (imp.sugestao?.cor_id) return { cor_id: imp.sugestao.cor_id, peloFilamento: imp.sugestao.cor_auto === imp.sugestao.cor_id };
  const c = corMaisProxima(filamentoPrincipal(imp)?.cor_hex, cores);
  return { cor_id: c || "", peloFilamento: !!c };
}

/** Junta as pendentes do mesmo arquivo e da mesma cor: viram um grupo que se lança de uma vez. */
export function agrupar(pendentes, cores) {
  const grupos = new Map();
  for (const imp of pendentes) {
    const cor = corSugerida(imp, cores);
    const chave = `${simples(imp.titulo).replace(/\.(gcode\.)?3mf$/, "").trim()}|${cor.cor_id || hexDe(filamentoPrincipal(imp)?.cor_hex)}`;
    if (!grupos.has(chave)) grupos.set(chave, { chave, titulo: imp.titulo, imps: [], cor });
    grupos.get(chave).imps.push(imp);
  }
  return [...grupos.values()];
}

function ChipsFilamento({ filamentos }) {
  if (!filamentos?.length) return null;
  return (
    <div className="flex flex-wrap gap-1">
      {filamentos.map((f, k) => (
        <span key={k} className="inline-flex items-center gap-1.5 rounded-full border bg-white px-2 py-0.5 text-[11px] text-neutro-700">
          <Bolinha hex={hexDe(f.cor_hex)} className="h-2.5 w-2.5" />
          {f.material || "Filamento"} · <span className="tnum">{num(Math.round(f.gramas))} g</span>
        </span>
      ))}
    </div>
  );
}

/** Um grupo de impressões iguais com o formulário na própria linha (o estado fica aqui e sobrevive às atualizações automáticas). */
function GrupoPendente({ g, cad, hoje, aoMudar, indice, ordem }) {
  const api = useApi();
  // um arquivo repetido em muitas impressoras: as etiquetas de cada impressão também são paginadas (o rodapé só aparece quando passam de 10)
  const pagImps = usePaginacaoFixa(g.imps, { chave: "prod.pendentes.impressoes", padrao: 10 });
  const podeEditar = useEdicao();
  const { usuario } = useSessao();
  const inicial = useMemo(() => {
    const imp = g.imps[0];
    const p = palpite(imp.titulo, cad.modelos);
    const s = imp.sugestao || {};
    return { modelo_id: s.modelo_id || p.modelo_id, cor_id: g.cor.cor_id, quantidade: String(s.quantidade || p.quantidade || ""), lembrar: true };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [f, setF] = useState(inicial);
  const [ocupado, setOcupado] = useState(false);
  const modelos = cad.modelos.filter((m) => m.ativo).map((m) => [m.id, m.nome]);
  const cores = cad.cores.filter((c) => c.ativo).map((c) => [c.id, c.nome]);
  const pronto = f.modelo_id && f.cor_id && Number(f.quantidade) > 0;
  const n = g.imps.length;
  const corEscolhida = cad.cores.find((c) => c.id === f.cor_id);
  const peloFilamento = g.cor.peloFilamento && f.cor_id === g.cor.cor_id;

  const lancar = async () => {
    setOcupado(true);
    let feitas = 0;
    let outras = 0;
    const erros = [];
    // uma por vez; o "lembrar" vai só na última (senão a regra lançaria as outras do grupo antes da vez delas)
    for (let k = 0; k < n; k++) {
      try {
        const r = await api("post", `/producao/impressoes/${g.imps[k].id}/lancar`, {
          modelo_id: f.modelo_id, cor_id: f.cor_id, quantidade: Number(f.quantidade), lembrar: f.lembrar && k === n - 1, responsavel: usuario?.nome || "",
        });
        feitas++;
        outras += r?.outras_lancadas || 0;
      } catch (e) { erros.push(errMsg(e)); }
    }
    const mod = cad.modelos.find((m) => m.id === f.modelo_id)?.nome || "";
    if (feitas) {
      toast.success(`${num(feitas * Number(f.quantidade))}× ${mod} lançados na produção${n > 1 ? ` (${feitas} impressões)` : ""}${outras ? ` · mais ${outras} impressão(ões) do mesmo arquivo lançadas também` : ""}`);
    }
    if (erros.length) toast.error(erros[0]);
    aoMudar();
    setOcupado(false);
  };
  const ignorar = async (lista) => {
    setOcupado(true);
    try {
      for (const imp of lista) await api("post", `/producao/impressoes/${imp.id}/ignorar`);
      toast.success(lista.length > 1 ? `${lista.length} impressões ignoradas (não entram na produção)` : "Impressão ignorada (não entra na produção)");
      aoMudar();
    } catch (e) { toast.error(errMsg(e)); }
    setOcupado(false);
  };

  const e = entrada(ordem ?? indice, { passo: 40, limite: 10 });
  return (
    <li className={`py-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:items-start ${e.className}`} style={e.style} data-testid="pendente-grupo" data-qtd={n}>
      <div className="min-w-0 space-y-1.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-sm font-medium text-neutro-900 truncate" title={g.titulo}>{g.titulo}</span>
          {n > 1 && <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900 tnum">×{n}</span>}
        </div>
        <ChipsFilamento filamentos={g.imps[0].filamentos} />
        <ul className="flex flex-wrap gap-1">
          {pagImps.visiveis.map((imp) => (
            <li key={imp.id} className="inline-flex items-center gap-1 rounded-md bg-neutro-100 pl-2 pr-0.5 py-0.5 text-[11px] text-neutro-600" data-testid="pendente" data-id={imp.id}>
              {imp.impressora || imp.serial || "Impressora não identificada"} · terminou {quando(imp.fim || imp.inicio, hoje)}
              {podeEditar && n > 1 && (
                <button type="button" onClick={() => ignorar([imp])} disabled={ocupado} className="grid h-5 w-5 place-items-center rounded text-neutro-400 hover:bg-white hover:text-red-600"
                  title="Ignorar só esta" data-testid="ignorar-uma"><X className="h-3 w-3" /></button>
              )}
            </li>
          ))}
        </ul>
        {n > TAMANHOS[0] && <Paginacao pag={pagImps} rotulo="impressões" testid={`pend-${indice}-paginacao`} className="!border-t-0 !pt-1 text-xs" />}
      </div>
      {!podeEditar ? <p className="text-xs text-neutro-500">Aguardando confirmação de quem pode editar esta aba.</p> : <div className="space-y-2">
        <div className="grid grid-cols-2 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_80px] gap-2">
          <SelectBusca value={f.modelo_id} onChange={(v) => setF((x) => ({ ...x, modelo_id: v }))} opcoes={modelos} placeholder="Modelo" className="col-span-2 sm:col-span-1" testid={`pend-${indice}-modelo`} />
          <div className="relative">
            <SelectBusca value={f.cor_id} onChange={(v) => setF((x) => ({ ...x, cor_id: v }))} opcoes={cores} placeholder="Cor" testid={`pend-${indice}-cor`} />
            {corEscolhida && <Bolinha hex={corEscolhida.hex} className="pointer-events-none absolute right-8 top-1/2 -translate-y-1/2 h-3.5 w-3.5" />}
          </div>
          <Input value={f.quantidade} onChange={(e) => setF((x) => ({ ...x, quantidade: e.target.value.replace(/\D/g, "") }))} inputMode="numeric" placeholder="Qtd."
            className="tnum" aria-label={n > 1 ? "Vasos por impressão" : "Quantidade de vasos"} title={n > 1 ? "Vasos por impressão" : undefined} data-testid={`pend-${indice}-qtd`} />
        </div>
        {peloFilamento && (
          <p className="text-[11px] text-brand-700 flex items-center gap-1" data-testid={`pend-${indice}-cor-filamento`}>
            <Sparkles className="h-3 w-3" />Cor escolhida pelo filamento da impressora
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <label className="flex items-center gap-2 text-xs text-neutro-600 cursor-pointer mr-auto">
            <Checkbox checked={f.lembrar} onCheckedChange={(v) => setF((x) => ({ ...x, lembrar: !!v }))} data-testid={`pend-${indice}-lembrar`} />
            Lembrar para as próximas impressões deste arquivo
          </label>
          <Button variant="ghost" size="sm" onClick={() => ignorar(g.imps)} disabled={ocupado} className="text-neutro-500" data-testid={`pend-${indice}-ignorar`}>
            {n > 1 ? `Ignorar as ${n}` : "Ignorar"}
          </Button>
          <Button size="sm" onClick={lancar} disabled={!pronto || ocupado} data-testid={`pend-${indice}-lancar`}>
            {ocupado ? "Lançando..." : n > 1 ? `Lançar as ${n} iguais` : "Lançar"}
            {pronto && n > 1 && <span className="ml-1 rounded bg-white/20 px-1 tnum">{num(n * Number(f.quantidade))} vasos</span>}
          </Button>
        </div>
      </div>}
    </li>
  );
}

/** Caixa de entrada: o que pede ação fica no topo do painel. */
export function CaixaEntrada({ pendentes, cad, hoje, aoMudar }) {
  // mais antigas primeiro: as que chegam na atualização automática entram no fim e não empurram o grupo que está sendo preenchido
  const grupos = useMemo(() => {
    const ord = [...(pendentes || [])].sort((a, b) => String(a.fim || a.inicio).localeCompare(String(b.fim || b.inicio)));
    return agrupar(ord, cad.cores);
  }, [pendentes, cad.cores]);
  const pag = usePaginacaoFixa(grupos, { chave: "prod.pendentes", padrao: 10 });
  const topo = useTopoAoPaginar(pag.pagina);
  if (!pendentes?.length) return null;
  const repetidos = grupos.filter((g) => g.imps.length > 1).length;
  return (
    <Card ref={topo} className="shadow-none min-w-0 scroll-mt-24 border-amber-200 animate-in fade-in slide-in-from-top-2 duration-500" data-testid="secao-pendentes">
      <CardHeader className="pb-1">
        <CardTitle className="text-base flex items-center gap-2">
          <span className="relative grid h-7 w-7 place-items-center rounded-lg bg-amber-100 text-amber-700">
            <Inbox className="h-4 w-4" />
            <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-amber-500 animate-pulse" />
          </span>
          Caixa de entrada <span className="text-sm font-normal text-neutro-500">({pendentes.length} impressão(ões) para confirmar)</span>
        </CardTitle>
        <p className="text-xs text-neutro-500">
          Diga o que saiu de cada impressão.{repetidos > 0 && " Impressões do mesmo arquivo e da mesma cor estão juntas: lance todas de uma vez."}
          {" "}Com “Lembrar”, as próximas do mesmo arquivo entram na produção sozinhas.
        </p>
      </CardHeader>
      <CardContent>
        <ul className="divide-y">
          {pag.visiveis.map((g, n) => <GrupoPendente key={g.chave} g={g} cad={cad} hoje={hoje} aoMudar={aoMudar} indice={pag.inicio + n} ordem={n} />)}
        </ul>
        <Paginacao pag={pag} rotulo="grupos para confirmar" testid="pendentes-paginacao" className="mt-1" />
      </CardContent>
    </Card>
  );
}
