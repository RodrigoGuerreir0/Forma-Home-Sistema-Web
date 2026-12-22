import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Printer, CheckCircle2, AlertTriangle, Layers, Boxes, Inbox, RotateCcw, Link2, Tv, LayoutGrid, GanttChart, History } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SelectBusca } from "@/components/ui/select-busca";
import { PillSelect } from "@/components/PillSelect";
import { Contador } from "@/components/Contador";
import { EstadoErro, EstadoVazio } from "@/components/Estado";
import { SkeletonKpis, SkeletonCartoes, SkeletonLinhas } from "@/components/ui/skeleton";
import { useApi, useResource, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";
import { entrada } from "@/lib/movimento";
import { Paginacao } from "@/components/Paginacao";
import { num, Bolinha, useLocal, usePaginacaoFixa, useTopoAoPaginar } from "./comum";
import { SEM_SINAL_MS, somaDias, kg, haQuanto, quando, duracao } from "./impressoras-util";
import { CardImpressora } from "./CardImpressora";
import { CaixaEntrada, agrupar } from "./CaixaEntrada";
import { LinhaDoTempo } from "./LinhaDoTempo";
import { ModoTV } from "./ModoTV";

const ATUALIZA_MS = 60000;

function Kpi({ label, valor, texto, detalhe, icon: Icon, tom = "neutro", testid, i = 0 }) {
  const destaque = tom === "amber" ? "border-amber-300 bg-amber-50" : "";
  const corIcone = { neutro: "text-neutro-400", amber: "text-amber-600", red: "text-red-500", brand: "text-brand-600", green: "text-green-600" }[tom];
  const e = entrada(i, { passo: 50 });
  return (
    <Card className={`shadow-none min-w-0 ${destaque} ${e.className}`} style={e.style} data-testid={testid}>
      <CardContent className="p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-neutro-500 uppercase tracking-wide leading-tight">{label}</span>
          <Icon className={`h-4 w-4 shrink-0 ${corIcone}`} />
        </div>
        <div className={`mt-1.5 text-2xl font-semibold tnum ${tom === "amber" ? "text-amber-900" : "text-neutro-900"}`}>{texto ?? <Contador valor={valor} />}</div>
        {detalhe && <div className="mt-0.5 text-xs text-neutro-500 truncate">{detalhe}</div>}
      </CardContent>
    </Card>
  );
}

function Selo({ imp, aoReabrir }) {
  if (imp.status === "imprimindo") return <span className="inline-flex items-center rounded-full bg-brand-50 text-brand-800 border border-brand-200 px-2 py-0.5 text-xs font-medium">Imprimindo</span>;
  if (imp.situacao === "lancada" && imp.lancamento) {
    const l = imp.lancamento;
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 text-green-800 border border-green-200 px-2 py-0.5 text-xs font-medium whitespace-nowrap">
        <Bolinha hex={l.hex} className="h-2.5 w-2.5" />{num(l.quantidade)}× {l.modelo} · {l.cor}
      </span>
    );
  }
  if (imp.situacao === "pendente") return <span className="inline-flex items-center rounded-full bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 text-xs font-medium">Para confirmar</span>;
  if (imp.situacao === "perda") return <span className="inline-flex items-center rounded-full bg-red-50 text-red-700 border border-red-200 px-2 py-0.5 text-xs font-medium">{imp.status === "cancelada" ? "Cancelada" : "Falhou"}</span>;
  if (imp.situacao === "ignorada") {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        <span className="inline-flex items-center rounded-full bg-neutro-100 text-neutro-600 border px-2 py-0.5 text-xs font-medium">Ignorada</span>
        {aoReabrir && <Button variant="ghost" size="sm" className="h-6 px-1.5 text-xs text-brand-700" onClick={() => aoReabrir(imp)} data-testid="reabrir"><RotateCcw className="h-3 w-3" />Reabrir</Button>}
      </span>
    );
  }
  return <span className="text-xs text-neutro-400">{imp.situacao}</span>;
}

const PERIODOS = [{ valor: "hoje_ontem", label: "Hoje e ontem" }, { valor: "hoje", label: "Hoje" }, { valor: "7dias", label: "7 dias" }];
const VISTAS = [{ valor: "grade", label: "Agora", icon: LayoutGrid }, { valor: "tempo", label: "Linha do tempo", icon: GanttChart }];

/** ?tv=1 abre direto no modo TV (para deixar a TV da fábrica já no endereço certo). */
const pediuTv = () => { try { return new URLSearchParams(window.location.search).get("tv") === "1"; } catch { return false; } };

export default function Impressoras() {
  const api = useApi();
  const podeEditar = useEdicao();
  const [v, setV] = useState(0); // muda para recarregar tudo depois de uma ação
  const [agora, setAgora] = useState(() => Date.now());
  const [periodo, setPeriodo] = useState("hoje_ontem");
  const [vista, setVista] = useLocal("fh.prod.vista", "grade");
  const [tv, setTv] = useState(pediuTv);
  const { data: painel, error: erroPainel, reload: rPainel } = useResource("/producao/painel", { v });
  const { data: cad, error: erroCad, reload: rCad } = useResource("/producao/cadastros");
  const hoje = painel?.hoje;
  const faixa = !hoje ? null : periodo === "hoje" ? [hoje, hoje] : periodo === "7dias" ? [somaDias(hoje, -6), hoje] : [somaDias(hoje, -1), hoje];
  const { data: recentes, error: erroRec, reload: rRecentes } = useResource(faixa ? "/producao/impressoes" : null, faixa ? { inicio: faixa[0], fim: faixa[1], v } : null);
  const { data: pendentes, reload: rPendentes } = useResource("/producao/impressoes", { situacao: "pendente", v });

  // atualiza sozinho (os formulários das pendentes guardam o que já foi digitado); a contagem regressiva anda sozinha a cada segundo
  useEffect(() => {
    const t = setInterval(() => { setAgora(Date.now()); rPainel(); rRecentes(); rPendentes(); }, ATUALIZA_MS);
    return () => clearInterval(t);
  }, [rPainel, rRecentes, rPendentes]);

  const grupos = useMemo(() => (cad ? agrupar(pendentes || [], cad.cores) : []), [pendentes, cad]);
  // em andamento no topo; depois as terminadas, da mais recente para a mais antiga (pelo horário mostrado)
  const lista = useMemo(() => [...(recentes || [])].sort((a, b) => (a.status === "imprimindo" ? 0 : 1) - (b.status === "imprimindo" ? 0 : 1)
    || String(b.fim || b.inicio).localeCompare(String(a.fim || a.inicio))), [recentes]);
  // a atualização a cada minuto não tira a pessoa da página em que está; trocar o período volta para a 1ª
  const pagRec = usePaginacaoFixa(lista, { chave: "prod.impressoes", padrao: 25 }, periodo);
  const topoRec = useTopoAoPaginar(pagRec.pagina);
  const recarregar = () => { setAgora(Date.now()); setV((x) => x + 1); };
  const sairTv = useCallback(() => setTv(false), []);
  const entrarTv = () => {
    document.documentElement.requestFullscreen?.().catch(() => {}); // sem permissão de tela cheia, abre igual (ocupa a janela)
    setTv(true);
  };
  const reabrir = async (imp) => {
    try { await api("post", `/producao/impressoes/${imp.id}/reabrir`); toast.success("Impressão voltou para confirmar"); recarregar(); } catch (e) { toast.error(errMsg(e)); }
  };
  const vincular = async (serial, impressora_id) => {
    try {
      await api("put", "/producao/integracao/vincular", { serial, impressora_id });
      toast.success("Máquina ligada à impressora cadastrada");
      recarregar();
    } catch (e) { toast.error(errMsg(e)); }
  };

  if ((erroPainel && !painel) || (erroCad && !cad)) return <EstadoErro erro={erroPainel || erroCad} onTentar={() => { rPainel(); rCad(); }} />;
  if (!painel || !cad) return <div className="space-y-5"><SkeletonKpis n={6} /><SkeletonCartoes n={6} /></div>;
  const t = painel.totais;
  const semDados = !painel.ultima_sincronizacao;
  const sincAtrasada = !semDados && agora - Date.parse(painel.ultima_sincronizacao) > SEM_SINAL_MS;
  const ativas = cad.impressoras.filter((i) => i.ativa);
  const listaVisivel = pagRec.visiveis;

  return (
    <div className="space-y-5">
      {tv && <ModoTV painel={painel} grupos={grupos} agora={agora} onSair={sairTv} />}

      <div className="flex flex-wrap items-center justify-between gap-2 -mt-2 text-xs">
        <span className={`inline-flex items-center gap-1.5 ${sincAtrasada ? "text-amber-700" : "text-neutro-500"}`} data-testid="ultima-sinc">
          <span className={`h-2 w-2 rounded-full ${semDados ? "bg-neutro-300" : sincAtrasada ? "bg-amber-500" : "bg-green-500 animate-pulse"}`} />
          {semDados ? "Nenhum dado recebido das impressoras ainda" : `Última sincronização ${haQuanto(painel.ultima_sincronizacao, agora)}`}
        </span>
        <span className="flex items-center gap-3">
          <span className="text-neutro-400 hidden sm:inline">Atualiza sozinho a cada minuto</span>
          {!semDados && <Button variant="outline" size="sm" className="h-7 text-xs" onClick={entrarTv} data-testid="modo-tv-abrir" title="Tela cheia para a TV da fábrica">
            <Tv className="h-3.5 w-3.5" />Modo TV
          </Button>}
        </span>
      </div>

      {/* o que pede ação fica em cima */}
      <CaixaEntrada pendentes={pendentes} cad={cad} hoje={hoje} aoMudar={recarregar} />

      {semDados ? (
        <Card className="shadow-none border-dashed" data-testid="painel-vazio">
          <CardContent className="p-5 flex gap-4 items-start">
            <div className="rounded-full bg-brand-50 p-2.5 shrink-0"><Printer className="h-5 w-5 text-brand-700" /></div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-neutro-900">O painel ainda não recebeu dados das impressoras.</p>
              <p className="text-sm text-neutro-600">
                Ele se preenche sozinho quando a conexão com as impressoras estiver ativa: estado de cada máquina, impressões do dia e filamento gasto.
                Cada impressão concluída vira lançamento de produção, automático ou depois de você confirmar aqui.
              </p>
              {!painel.configurada && <p className="text-xs text-neutro-500">A integração ainda não está configurada na API (falta definir o token da integração).</p>}
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 xl:grid-cols-6">
          <Kpi i={0} label="Imprimindo agora" valor={t.imprimindo} icon={Printer} tom="brand" detalhe={`de ${painel.impressoras.length} impressoras`} testid="kpi-imprimindo" />
          <Kpi i={1} label="Concluídas hoje" valor={t.concluidas_hoje} icon={CheckCircle2} tom="green" detalhe="impressões terminadas" testid="kpi-concluidas" />
          <Kpi i={2} label="Falhas hoje" valor={t.falhas_hoje} icon={AlertTriangle} tom={t.falhas_hoje ? "red" : "neutro"}
            detalhe={t.falhas_hoje ? `${num(t.gramas_perdidas_hoje)} g perdidos` : "nenhuma falha"} testid="kpi-falhas" />
          <Kpi i={3} label="Filamento hoje" texto={`${kg(t.gramas_hoje)} kg`} icon={Layers} detalhe="só o que já terminou" testid="kpi-filamento" />
          <Kpi i={4} label="Vasos lançados hoje" valor={t.vasos_hoje} icon={Boxes} detalhe="no estoque de produção" testid="kpi-vasos" />
          <Kpi i={5} label="Para confirmar" valor={t.pendentes} icon={Inbox} tom={t.pendentes > 0 ? "amber" : "neutro"}
            detalhe={t.pendentes > 0 ? "esperando você" : "tudo confirmado"} testid="kpi-pendentes" />
        </div>
      )}

      {painel.sem_vinculo?.length > 0 && (
        <Card className="shadow-none border-amber-200" data-testid="sem-vinculo">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2"><Link2 className="h-4 w-4 text-amber-600" />Máquinas sem vínculo</CardTitle>
            <p className="text-xs text-neutro-500">Chegaram impressões destas máquinas, mas o nome delas não bate com nenhuma impressora cadastrada.{podeEditar && " Diga qual é qual."}</p>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {painel.sem_vinculo.map((serial) => (
                <li key={serial} className="py-2 grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,280px)] sm:items-center">
                  <span className="text-sm">Número de série <b className="font-mono text-neutro-900">{serial}</b></span>
                  {podeEditar && <SelectBusca value="" onChange={(id) => vincular(serial, id)} placeholder="É a impressora..." testid={`vincular-${serial}`}
                    opcoes={ativas.map((i) => [i.id, i.serial ? `${i.nome} (trocar a máquina ligada)` : i.nome])} />}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <Card className="shadow-none min-w-0">
        <CardHeader className="pb-3 flex-row flex-wrap items-start justify-between gap-3 space-y-0">
          <div>
            <CardTitle className="text-base">Impressoras</CardTitle>
            <p className="text-xs text-neutro-500 mt-1">
              {vista === "tempo" ? "O dia de cada impressora, de 0h a 24h: quando imprimiu, quando falhou e quanto ficou parada." : "Estado agora e números de hoje. Sem sinal = nada recebido há mais de 30 minutos."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {!semDados && vista === "grade" && (
              <div className="hidden md:flex flex-wrap justify-end gap-x-3 gap-y-1 text-xs text-neutro-500">
                <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-brand-600" />{t.imprimindo} imprimindo</span>
                <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-neutro-400" />{t.ociosas} livres</span>
                {t.com_problema > 0 && <span className="inline-flex items-center gap-1 text-red-700"><span className="h-2 w-2 rounded-full bg-red-600" />{t.com_problema} com problema</span>}
              </div>
            )}
            <PillSelect tamanho="sm" opcoes={VISTAS} valor={vista} onChange={setVista} rotulo="Como ver as impressoras" testid="vista" className="w-64" />
          </div>
        </CardHeader>
        <CardContent>
          {vista === "tempo" ? (
            <LinhaDoTempo impressoras={painel.impressoras} hoje={hoje} agora={agora} />
          ) : (
            <div className="grid gap-2.5 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6" data-testid="grade-impressoras">
              {painel.impressoras.map((i, n) => <CardImpressora key={i.id} i={i} agora={agora} estilo={entrada(n, { passo: 25 })} />)}
            </div>
          )}
        </CardContent>
      </Card>

      {!semDados && (
        <Card ref={topoRec} className="shadow-none min-w-0 scroll-mt-24" data-testid="secao-impressoes">
          <CardHeader className="pb-3 flex-row items-start justify-between gap-3 space-y-0 flex-wrap">
            <div>
              <CardTitle className="text-base">Últimas impressões</CardTitle>
              <p className="text-xs text-neutro-500 mt-1">O que cada impressora fez e o que virou produção.</p>
            </div>
            <PillSelect tamanho="sm" opcoes={PERIODOS} valor={periodo} onChange={setPeriodo} rotulo="Período" testid="periodo" className="w-full sm:w-72" />
          </CardHeader>
          <CardContent>
            {erroRec && !recentes ? <EstadoErro compacto erro={erroRec} onTentar={rRecentes} /> : !recentes ? <SkeletonLinhas n={5} colunas={5} /> : !recentes.length ? (
              <EstadoVazio compacto icone={History} titulo="Nenhuma impressão no período" />
            ) : (
              <>
                {/* celular: cartões */}
                <ul className="sm:hidden divide-y" data-testid="lista-impressoes">
                  {listaVisivel.map((imp) => (
                    <li key={imp.id} className="py-2.5 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs text-neutro-500">
                        <span className="truncate">{imp.impressora || imp.serial || "?"}</span>
                        <span className="tnum shrink-0">{quando(imp.fim || imp.inicio, hoje)}</span>
                      </div>
                      <div className="text-sm text-neutro-900 truncate" title={imp.titulo}>{imp.titulo}</div>
                      <div className="flex items-center justify-between gap-2">
                        <Selo imp={imp} aoReabrir={podeEditar ? reabrir : null} />
                        <span className={`text-xs tnum ${imp.situacao === "perda" ? "text-red-700" : "text-neutro-500"}`}>
                          {imp.status === "imprimindo" ? "" : `${duracao(imp.duracao_seg)} · `}{num(Math.round(imp.peso_g))} g
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
                {/* computador: tabela */}
                <div className="hidden sm:block overflow-x-auto -mx-1 px-1">
                  <table className="w-full text-sm min-w-[760px]" data-testid="tabela-impressoes">
                    <thead>
                      <tr className="text-xs text-neutro-500 border-b text-left">
                        <th className="font-medium py-2 pr-3">Horário</th>
                        <th className="font-medium py-2 pr-3">Impressora</th>
                        <th className="font-medium py-2 pr-3">Arquivo</th>
                        <th className="font-medium py-2 pr-3">Situação</th>
                        <th className="font-medium py-2 pr-3 text-right">Duração</th>
                        <th className="font-medium py-2 text-right">Gramas</th>
                      </tr>
                    </thead>
                    <tbody>
                      {listaVisivel.map((imp) => (
                        <tr key={imp.id} className="border-b last:border-0 align-middle" data-testid="linha-impressao" data-situacao={imp.situacao}>
                          <td className="py-2 pr-3 tnum whitespace-nowrap text-neutro-600">{quando(imp.fim || imp.inicio, hoje)}</td>
                          <td className="py-2 pr-3 whitespace-nowrap">{imp.impressora || <span className="text-neutro-400 font-mono text-xs">{imp.serial || "?"}</span>}</td>
                          <td className="py-2 pr-3 max-w-[260px] truncate" title={imp.titulo}>{imp.titulo}</td>
                          <td className="py-2 pr-3"><Selo imp={imp} aoReabrir={podeEditar ? reabrir : null} /></td>
                          <td className="py-2 pr-3 text-right tnum whitespace-nowrap text-neutro-600">{imp.status === "imprimindo" ? "–" : duracao(imp.duracao_seg)}</td>
                          <td className={`py-2 text-right tnum ${imp.situacao === "perda" ? "text-red-700" : ""}`}>{num(Math.round(imp.peso_g))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
            {recentes?.length > 0 && <Paginacao pag={pagRec} rotulo="impressões" testid="impressoes-paginacao" className="mt-2" />}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
