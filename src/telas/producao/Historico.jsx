import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Trash2, Search, History } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateField } from "@/components/DateField";
import { PillSelect } from "@/components/PillSelect";
import { Contador } from "@/components/Contador";
import { EstadoErro, EstadoVazio } from "@/components/Estado";
import { SkeletonLinhas } from "@/components/ui/skeleton";
import { Paginacao, usePaginacao } from "@/components/Paginacao";
import { useApi, useResource, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";
import { entrada } from "@/lib/movimento";
import { hojeISO, dataBR } from "@/lib/format";
import { Campo, num, Bolinha, useTopoAoPaginar } from "./comum";

const menos = (iso, n) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
const TIPOS = [{ valor: "todos", label: "Tudo" }, { valor: "entrada", label: "Produção" }, { valor: "baixa", label: "Baixas" }];
const DESFAZER_MS = 6000;
const simples = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function nomeDia(d, hoje) {
  if (d === hoje) return "Hoje";
  if (d === menos(hoje, 1)) return "Ontem";
  const s = new Date(d + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long" });
  return `${s.charAt(0).toUpperCase()}${s.slice(1)}, ${dataBR(d)}`;
}

/**
 * Histórico agrupado por dia. Apagar não abre diálogo: o lançamento some na hora e o aviso oferece "Desfazer";
 * a exclusão só vai para a API quando o aviso acaba (ou ao sair da tela).
 */
export default function Historico() {
  const api = useApi();
  const podeEditar = useEdicao();
  const hoje = hojeISO();
  const [f, setF] = useState({ inicio: menos(hoje, 30), fim: hoje, tipo: "todos" });
  const [busca, setBusca] = useState("");
  const [escondidos, setEscondidos] = useState(() => new Set());
  const timers = useRef(new Map()); // id -> timeout da exclusão adiada
  const { data: movs, error, reload } = useResource("/producao/movimentos", { inicio: f.inicio || undefined, fim: f.fim || undefined, tipo: f.tipo });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));

  const visiveis = useMemo(() => {
    const p = simples(busca).split(/\s+/).filter(Boolean);
    return (movs || []).filter((m) => !escondidos.has(m.id)).filter((m) => {
      if (!p.length) return true;
      const t = simples([m.modelo, m.cor, m.impressora, m.responsavel, m.motivo_nome, m.observacao].join(" "));
      return p.every((x) => t.includes(x));
    });
  }, [movs, escondidos, busca]);

  // pagina os lançamentos e agrupa por dia só os da página; o cabeçalho de cada dia soma o dia inteiro
  const pag = usePaginacao(visiveis, { chave: "prod.historico", padrao: 50 });
  const topo = useTopoAoPaginar(pag.pagina);
  const somaDia = useMemo(() => {
    const g = new Map();
    for (const m of visiveis) {
      if (!g.has(m.data)) g.set(m.data, { entrada: 0, baixa: 0 });
      g.get(m.data)[m.tipo] += m.quantidade;
    }
    return g;
  }, [visiveis]);
  const dias = useMemo(() => {
    const g = new Map();
    for (const m of pag.visiveis) {
      if (!g.has(m.data)) g.set(m.data, { data: m.data, itens: [], ...somaDia.get(m.data) });
      g.get(m.data).itens.push(m);
    }
    return [...g.values()];
  }, [pag.visiveis, somaDia]);
  // apagar (ou desfazer) muda o total e a paginação voltaria para a 1ª página: fica na página em que a pessoa estava
  const paginaAtual = useRef(pag.pagina);
  paginaAtual.current = pag.pagina;
  const manter = useRef(null);
  useEffect(() => {
    if (manter.current != null) { pag.setPagina(manter.current); manter.current = null; }
  }, [pag.total]); // eslint-disable-line react-hooks/exhaustive-deps
  const tot = useMemo(() => ({
    entrada: visiveis.filter((m) => m.tipo === "entrada").reduce((a, m) => a + m.quantidade, 0),
    baixa: visiveis.filter((m) => m.tipo === "baixa").reduce((a, m) => a + m.quantidade, 0),
  }), [visiveis]);

  const mostrar = (id) => setEscondidos((s) => { const n = new Set(s); n.delete(id); return n; });
  const executar = async (id) => {
    timers.current.delete(id);
    try { await api("delete", `/producao/movimentos/${id}`); await reload(); }
    catch (e) { toast.error(errMsg(e)); }
    mostrar(id); // apagado: já não vem mais da API; com erro: volta para a lista
  };
  const apagar = (m) => {
    manter.current = paginaAtual.current;
    setEscondidos((s) => new Set(s).add(m.id));
    timers.current.set(m.id, setTimeout(() => executar(m.id), DESFAZER_MS));
    toast(`${m.tipo === "entrada" ? "Produção" : "Baixa"} de ${num(m.quantidade)} ${m.modelo} ${m.cor} apagada`, {
      description: "O saldo de vasos prontos será recalculado.",
      duration: DESFAZER_MS,
      action: {
        label: "Desfazer",
        onClick: () => {
          clearTimeout(timers.current.get(m.id));
          timers.current.delete(m.id);
          manter.current = paginaAtual.current;
          mostrar(m.id);
        },
      },
    });
  };
  // saindo da tela com exclusões esperando: grava na hora
  useEffect(() => () => {
    for (const [id, t] of timers.current) { clearTimeout(t); api("delete", `/producao/movimentos/${id}`).catch(() => {}); }
    timers.current.clear();
  }, [api]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <Campo label="De" className="w-[calc(50%-6px)] sm:w-44"><DateField value={f.inicio} onChange={set("inicio")} /></Campo>
        <Campo label="Até" className="w-[calc(50%-6px)] sm:w-44"><DateField value={f.fim} onChange={set("fim")} /></Campo>
        <PillSelect opcoes={TIPOS} valor={f.tipo} onChange={set("tipo")} rotulo="Tipo" testid="hist-tipo" className="w-full sm:w-72" />
        <div className="relative w-full sm:w-56">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutro-400" />
          <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar modelo, cor, quem..." className="pl-8" data-testid="hist-busca" />
        </div>
        <div className="ml-auto text-sm text-neutro-600" data-testid="hist-totais">
          Impressos: <b className="text-neutro-900"><Contador valor={tot.entrada} /></b> · Baixas: <b className="text-neutro-900"><Contador valor={tot.baixa} /></b>
        </div>
      </div>

      {error && !movs ? <EstadoErro erro={error} onTentar={reload} /> : !movs ? <SkeletonLinhas n={8} /> : !dias.length ? (
        <Card className="shadow-none"><EstadoVazio icone={History} titulo={busca ? "Nada encontrado" : "Nenhum lançamento no período"}
          texto={busca ? "Tente outra palavra ou aumente o período." : "Mude as datas para ver lançamentos mais antigos."} /></Card>
      ) : (
        <div ref={topo} className="space-y-4 scroll-mt-24" data-testid="historico-producao">
          {dias.map((d, n) => {
            const e = entrada(n, { passo: 50, limite: 8 });
            return (
              <Card key={d.data} className={`shadow-none min-w-0 overflow-hidden ${e.className}`} style={e.style} data-testid="hist-dia" data-dia={d.data}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b bg-neutro-50/70 px-4 py-2.5">
                  <span className="text-sm font-semibold text-neutro-800">{nomeDia(d.data, hoje)}</span>
                  <span className="text-xs tnum">
                    {d.entrada > 0 && <span className="font-semibold text-green-700">+{num(d.entrada)} impressos</span>}
                    {d.entrada > 0 && d.baixa > 0 && <span className="text-neutro-300"> · </span>}
                    {d.baixa > 0 && <span className="font-semibold text-argila-700">−{num(d.baixa)} baixados</span>}
                  </span>
                </div>
                <ul className="divide-y">
                  {d.itens.map((m) => (
                    <li key={m.id} className="flex items-center gap-3 px-4 py-2.5 hover:bg-neutro-50/60 animate-in fade-in duration-300" data-testid="mov-linha" data-id={m.id}>
                      <span className={`hidden sm:inline-flex shrink-0 text-xs font-medium rounded px-2 py-0.5 ${m.tipo === "entrada" ? "border border-green-200 bg-green-50 text-green-700" : "border border-argila-200 bg-argila-50 text-argila-800"}`}>
                        {m.tipo === "entrada" ? "Produção" : "Baixa"}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 min-w-0"><Bolinha hex={m.hex} /><span className="truncate text-sm">{m.modelo} · {m.cor}</span></div>
                        <div className="text-xs text-neutro-500 truncate" title={m.observacao}>
                          {[m.motivo_nome, m.impressora, m.responsavel, m.observacao].filter(Boolean).join(" · ") || "—"}
                        </div>
                      </div>
                      <span className={`shrink-0 font-semibold tnum ${m.tipo === "baixa" ? "text-argila-700" : "text-green-700"}`}>{m.tipo === "baixa" ? "−" : "+"}{num(m.quantidade)}</span>
                      {podeEditar && (
                        <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 text-neutro-400 hover:text-red-600" title="Apagar lançamento" onClick={() => apagar(m)} data-testid="apagar-mov">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              </Card>
            );
          })}
          <Paginacao pag={pag} rotulo="lançamentos" testid="hist-paginacao" />
        </div>
      )}
    </div>
  );
}
