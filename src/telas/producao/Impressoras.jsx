import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Printer, CheckCircle2, AlertTriangle, Layers, Boxes, Inbox, RotateCcw, Link2, WifiOff } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { SelectBusca } from "@/components/ui/select-busca";
import { useApi, useResource, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";
import { dataBR } from "@/lib/format";
import { num, Bolinha } from "./comum";

const TZ = "America/Sao_Paulo";
const ATUALIZA_MS = 60000;
const SEM_SINAL_MS = 30 * 60000;
const PENDENTES_VISIVEIS = 15;
const RECENTES_VISIVEIS = 30;

const hora = (iso) => (iso ? new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: TZ }) : "");
const diaDe = (iso) => (iso ? new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso)) : "");
const somaDias = (dia, n) => new Date(Date.parse(`${dia}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const kg = (g) => new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format((Number(g) || 0) / 1000);
const simples = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function minutos(m) {
  if (m == null) return "";
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h} h ${m % 60} min` : `${h} h`;
}
function duracao(seg) {
  if (seg == null) return "–";
  return minutos(Math.max(1, Math.round(seg / 60)));
}
function haQuanto(iso, agora) {
  const m = Math.max(0, Math.round((agora - Date.parse(iso)) / 60000));
  if (m < 1) return "agora há pouco";
  if (m < 60) return `há ${m} min`;
  const h = Math.floor(m / 60);
  return h < 24 ? `há ${h} h${m % 60 ? ` ${m % 60} min` : ""}` : `em ${dataBR(diaDe(iso))} às ${hora(iso)}`;
}
/** Horário curto: só a hora se for hoje, senão dia/mês + hora. */
function quando(iso, hoje) {
  if (!iso) return "";
  const d = diaDe(iso);
  return d === hoje ? hora(iso) : `${d.slice(8, 10)}/${d.slice(5, 7)} ${hora(iso)}`;
}

/** Sem regra para o arquivo: tenta achar o modelo e a quantidade pelo nome ("Vaso Onda M x4" -> Vaso Onda M, 4). */
function palpite(titulo, modelos) {
  const t = simples(titulo).replace(/\.(gcode\.)?3mf$/, "");
  const m = [...modelos].filter((x) => x.ativo && t.includes(simples(x.nome))).sort((a, b) => b.nome.length - a.nome.length)[0];
  const q = t.match(/(?:^|\s)x\s?(\d{1,3})(?:\s|$)/) || t.match(/(\d{1,3})\s?(?:un|pcs|pecas)\b/);
  return { modelo_id: m?.id || "", quantidade: q ? q[1] : "" };
}

function Kpi({ label, valor, detalhe, icon: Icon, tom = "neutro", testid }) {
  const destaque = tom === "amber" ? "border-amber-300 bg-amber-50" : "";
  const corIcone = { neutro: "text-neutro-400", amber: "text-amber-600", red: "text-red-500", brand: "text-brand-600", green: "text-green-600" }[tom];
  return (
    <Card className={`shadow-none min-w-0 ${destaque}`} data-testid={testid}>
      <CardContent className="p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-neutro-500 uppercase tracking-wide leading-tight">{label}</span>
          <Icon className={`h-4 w-4 shrink-0 ${corIcone}`} />
        </div>
        <div className={`mt-1.5 text-2xl font-semibold tnum ${tom === "amber" ? "text-amber-900" : "text-neutro-900"}`}>{valor}</div>
        {detalhe && <div className="mt-0.5 text-xs text-neutro-500 truncate">{detalhe}</div>}
      </CardContent>
    </Card>
  );
}

/** Situação visual de uma impressora a partir do último estado recebido. */
function situacaoDe(i, agora) {
  const semSinal = !i.estado_em || agora - Date.parse(i.estado_em) > SEM_SINAL_MS;
  if (!i.estado || semSinal) return { chave: "sem_sinal", rotulo: "Sem sinal", apagada: true };
  if (i.estado === "offline") return { chave: "offline", rotulo: "Desligada", apagada: true };
  if (i.estado === "imprimindo") return { chave: "imprimindo", rotulo: "Imprimindo" };
  if (i.estado === "pausada") return { chave: "pausada", rotulo: "Pausada" };
  if (i.estado === "falha") return { chave: "falha", rotulo: "Falha" };
  return { chave: "ociosa", rotulo: "Livre" };
}

const ESTILO_CARD = {
  imprimindo: "border-brand-300 bg-brand-50/60",
  pausada: "border-amber-300 bg-amber-50",
  falha: "border-red-300 bg-red-50",
  ociosa: "",
  offline: "bg-neutro-50",
  sem_sinal: "bg-neutro-50",
};
const ESTILO_ROTULO = {
  imprimindo: "text-brand-800", pausada: "text-amber-800", falha: "text-red-700", ociosa: "text-neutro-600", offline: "text-neutro-400", sem_sinal: "text-neutro-400",
};
const PONTO = {
  imprimindo: "bg-brand-600", pausada: "bg-amber-500", falha: "bg-red-600", ociosa: "bg-neutro-400", offline: "bg-neutro-300", sem_sinal: "bg-neutro-300",
};

function CardImpressora({ i, agora }) {
  const s = situacaoDe(i, agora);
  const h = i.hoje;
  return (
    <div className={`rounded-lg border p-3 min-w-0 flex flex-col gap-2 ${ESTILO_CARD[s.chave]}`} data-testid="card-impressora" data-estado={s.chave}>
      <div className="flex items-center justify-between gap-2 min-w-0">
        <span className={`text-sm font-semibold truncate ${s.apagada ? "text-neutro-500" : "text-neutro-900"}`} title={i.nome}>{i.nome}</span>
        {s.chave === "offline" || s.chave === "sem_sinal" ? <WifiOff className="h-3.5 w-3.5 text-neutro-300 shrink-0" /> : null}
      </div>
      <div className={`flex items-center gap-1.5 text-xs font-medium ${ESTILO_ROTULO[s.chave]}`}>
        <span className={`h-2 w-2 rounded-full shrink-0 ${PONTO[s.chave]}`} />
        {s.rotulo}
        {s.chave === "imprimindo" && i.progresso != null && <span className="ml-auto tnum">{i.progresso}%</span>}
      </div>
      <div className="min-h-[34px] text-xs leading-snug">
        {s.chave === "imprimindo" ? (
          <>
            <div className="h-1.5 rounded-full bg-brand-100 overflow-hidden">
              <div className="h-full bg-brand-600 rounded-full" style={{ width: `${Math.min(100, i.progresso || 0)}%` }} />
            </div>
            <div className="mt-1 truncate text-neutro-700" title={i.trabalho_atual || ""}>{i.trabalho_atual || "—"}</div>
            {i.restante_min != null && <div className="text-neutro-500">faltam {minutos(i.restante_min)}</div>}
          </>
        ) : s.chave === "falha" || s.chave === "pausada" ? (
          <div className={`line-clamp-2 ${s.chave === "falha" ? "text-red-700" : "text-amber-800"}`}>
            {i.trabalho_atual || (s.chave === "falha" ? "Erro na impressora" : "Impressão pausada")}
            {i.progresso != null ? ` · parou em ${i.progresso}%` : ""}
          </div>
        ) : s.chave === "sem_sinal" && i.estado_em ? (
          <div className="text-neutro-400">último sinal {haQuanto(i.estado_em, agora)}</div>
        ) : i.ultima ? (
          <div className="text-neutro-500 truncate" title={i.ultima.titulo}>Última: {i.ultima.titulo}</div>
        ) : null}
      </div>
      <div className="grid grid-cols-3 gap-1 border-t pt-2 text-center tnum">
        <div><div className={`text-sm font-semibold ${s.apagada ? "text-neutro-500" : "text-neutro-900"}`}>{h.concluidas + h.falhas}{h.falhas ? <span className="text-red-600 text-xs font-medium"> ·{h.falhas}✕</span> : null}</div><div className="text-[10px] text-neutro-500" title="impressões">impr.</div></div>
        <div><div className={`text-sm font-semibold ${s.apagada ? "text-neutro-500" : "text-neutro-900"}`}>{num(h.vasos)}</div><div className="text-[10px] text-neutro-500">vasos</div></div>
        <div><div className={`text-sm font-semibold ${s.apagada ? "text-neutro-500" : "text-neutro-900"}`}>{num(h.gramas)}</div><div className="text-[10px] text-neutro-500">gramas</div></div>
      </div>
    </div>
  );
}

function ChipsFilamento({ filamentos }) {
  if (!filamentos?.length) return null;
  return (
    <div className="flex flex-wrap gap-1">
      {filamentos.map((f, k) => (
        <span key={k} className="inline-flex items-center gap-1.5 rounded-full border bg-white px-2 py-0.5 text-[11px] text-neutro-700">
          <Bolinha hex={f.cor_hex ? `#${String(f.cor_hex).replace("#", "")}` : ""} className="h-2.5 w-2.5" />
          {f.material || "Filamento"} · <span className="tnum">{num(Math.round(f.gramas))} g</span>
        </span>
      ))}
    </div>
  );
}

/** Uma impressão pendente com o formulário de confirmação na própria linha (o estado fica aqui, sobrevive às atualizações automáticas). */
function LinhaPendente({ imp, cad, hoje, aoMudar, indice }) {
  const api = useApi();
  const podeEditar = useEdicao();
  const inicial = useMemo(() => {
    const p = palpite(imp.titulo, cad.modelos);
    const s = imp.sugestao || {};
    return { modelo_id: s.modelo_id || p.modelo_id, cor_id: s.cor_id || "", quantidade: String(s.quantidade || p.quantidade || ""), lembrar: true };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [f, setF] = useState(inicial);
  const [ocupado, setOcupado] = useState(false);
  const modelos = cad.modelos.filter((m) => m.ativo).map((m) => [m.id, m.nome]);
  const cores = cad.cores.filter((c) => c.ativo).map((c) => [c.id, c.nome]);
  const pronto = f.modelo_id && f.cor_id && Number(f.quantidade) > 0;

  const lancar = async () => {
    setOcupado(true);
    try {
      const r = await api("post", `/producao/impressoes/${imp.id}/lancar`, { modelo_id: f.modelo_id, cor_id: f.cor_id, quantidade: Number(f.quantidade), lembrar: f.lembrar });
      const mod = cad.modelos.find((m) => m.id === f.modelo_id)?.nome || "";
      toast.success(`${num(f.quantidade)}× ${mod} lançados na produção${r?.outras_lancadas ? ` · mais ${r.outras_lancadas} impressão(ões) do mesmo arquivo lançadas também` : ""}`);
      aoMudar();
    } catch (e) { toast.error(errMsg(e)); setOcupado(false); }
  };
  const ignorar = async () => {
    setOcupado(true);
    try {
      await api("post", `/producao/impressoes/${imp.id}/ignorar`);
      toast.success("Impressão ignorada (não entra na produção)");
      aoMudar();
    } catch (e) { toast.error(errMsg(e)); setOcupado(false); }
  };

  return (
    <li className="py-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:items-center" data-testid="pendente" data-id={imp.id}>
      <div className="min-w-0 space-y-1">
        <div className="text-sm font-medium text-neutro-900 truncate" title={imp.titulo}>{imp.titulo}</div>
        <div className="text-xs text-neutro-500">{imp.impressora || imp.serial || "Impressora não identificada"} · terminou {quando(imp.fim || imp.inicio, hoje)}</div>
        <ChipsFilamento filamentos={imp.filamentos} />
      </div>
      {!podeEditar ? <p className="text-xs text-neutro-500">Aguardando confirmação de quem pode editar esta aba.</p> : <div className="space-y-2">
        <div className="grid grid-cols-2 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_80px] gap-2">
          <SelectBusca value={f.modelo_id} onChange={(v) => setF((x) => ({ ...x, modelo_id: v }))} opcoes={modelos} placeholder="Modelo" className="col-span-2 sm:col-span-1" testid={`pend-${indice}-modelo`} />
          <SelectBusca value={f.cor_id} onChange={(v) => setF((x) => ({ ...x, cor_id: v }))} opcoes={cores} placeholder="Cor" testid={`pend-${indice}-cor`} />
          <Input value={f.quantidade} onChange={(e) => setF((x) => ({ ...x, quantidade: e.target.value.replace(/\D/g, "") }))} inputMode="numeric" placeholder="Qtd."
            className="tnum" aria-label="Quantidade de vasos" data-testid={`pend-${indice}-qtd`} />
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <label className="flex items-center gap-2 text-xs text-neutro-600 cursor-pointer mr-auto">
            <Checkbox checked={f.lembrar} onCheckedChange={(v) => setF((x) => ({ ...x, lembrar: !!v }))} data-testid={`pend-${indice}-lembrar`} />
            Lembrar para as próximas impressões deste arquivo
          </label>
          <Button variant="ghost" size="sm" onClick={ignorar} disabled={ocupado} className="text-neutro-500" data-testid={`pend-${indice}-ignorar`}>Ignorar</Button>
          <Button size="sm" onClick={lancar} disabled={!pronto || ocupado} data-testid={`pend-${indice}-lancar`}>Lançar</Button>
        </div>
      </div>}
    </li>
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

const PERIODOS = [["hoje_ontem", "Hoje e ontem"], ["hoje", "Hoje"], ["7dias", "7 dias"]];

export default function Impressoras() {
  const api = useApi();
  const podeEditar = useEdicao();
  const [v, setV] = useState(0); // muda para recarregar tudo depois de uma ação
  const [agora, setAgora] = useState(() => Date.now());
  const [periodo, setPeriodo] = useState("hoje_ontem");
  const [todasPend, setTodasPend] = useState(false);
  const [todasRec, setTodasRec] = useState(false);
  const { data: painel, error: erroPainel, reload: rPainel } = useResource("/producao/painel", { v });
  const { data: cad } = useResource("/producao/cadastros");
  const hoje = painel?.hoje;
  const faixa = !hoje ? null : periodo === "hoje" ? [hoje, hoje] : periodo === "7dias" ? [somaDias(hoje, -6), hoje] : [somaDias(hoje, -1), hoje];
  const { data: recentes, reload: rRecentes } = useResource(faixa ? "/producao/impressoes" : null, faixa ? { inicio: faixa[0], fim: faixa[1], v } : null);
  const { data: pendentes, reload: rPendentes } = useResource("/producao/impressoes", { situacao: "pendente", v });

  // atualiza sozinho (os formulários das pendentes guardam o que já foi digitado)
  useEffect(() => {
    const t = setInterval(() => { setAgora(Date.now()); rPainel(); rRecentes(); rPendentes(); }, ATUALIZA_MS);
    return () => clearInterval(t);
  }, [rPainel, rRecentes, rPendentes]);

  const recarregar = () => { setAgora(Date.now()); setV((x) => x + 1); };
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

  if (erroPainel && !painel) return <p className="text-sm text-red-600">{errMsg(erroPainel)}</p>;
  if (!painel || !cad) return <p className="text-sm text-neutro-500">Carregando...</p>;
  const t = painel.totais;
  const semDados = !painel.ultima_sincronizacao;
  const sincAtrasada = !semDados && agora - Date.parse(painel.ultima_sincronizacao) > SEM_SINAL_MS;
  // mais antigas primeiro: as que chegam na atualização automática entram no fim e não empurram a linha que está sendo preenchida
  const pend = [...(pendentes || [])].sort((a, b) => String(a.fim || a.inicio).localeCompare(String(b.fim || b.inicio)));
  const pendVisiveis = todasPend ? pend : pend.slice(0, PENDENTES_VISIVEIS);
  const ativas = cad.impressoras.filter((i) => i.ativa);
  // em andamento no topo; depois as terminadas, da mais recente para a mais antiga (pelo horário mostrado)
  const lista = [...(recentes || [])].sort((a, b) => (a.status === "imprimindo" ? 0 : 1) - (b.status === "imprimindo" ? 0 : 1)
    || String(b.fim || b.inicio).localeCompare(String(a.fim || a.inicio)));
  const listaVisivel = todasRec ? lista : lista.slice(0, RECENTES_VISIVEIS);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 -mt-2 text-xs">
        <span className={`inline-flex items-center gap-1.5 ${sincAtrasada ? "text-amber-700" : "text-neutro-500"}`} data-testid="ultima-sinc">
          <span className={`h-2 w-2 rounded-full ${semDados ? "bg-neutro-300" : sincAtrasada ? "bg-amber-500" : "bg-green-500"}`} />
          {semDados ? "Nenhum dado recebido das impressoras ainda" : `Última sincronização ${haQuanto(painel.ultima_sincronizacao, agora)}`}
        </span>
        <span className="text-neutro-400">Atualiza sozinho a cada minuto</span>
      </div>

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
          <Kpi label="Imprimindo agora" valor={num(t.imprimindo)} icon={Printer} tom="brand" detalhe={`de ${painel.impressoras.length} impressoras`} testid="kpi-imprimindo" />
          <Kpi label="Concluídas hoje" valor={num(t.concluidas_hoje)} icon={CheckCircle2} tom="green" detalhe="impressões terminadas" testid="kpi-concluidas" />
          <Kpi label="Falhas hoje" valor={num(t.falhas_hoje)} icon={AlertTriangle} tom={t.falhas_hoje ? "red" : "neutro"}
            detalhe={t.falhas_hoje ? `${num(t.gramas_perdidas_hoje)} g perdidos` : "nenhuma falha"} testid="kpi-falhas" />
          <Kpi label="Filamento hoje" valor={`${kg(t.gramas_hoje)} kg`} icon={Layers} detalhe="só o que já terminou" testid="kpi-filamento" />
          <Kpi label="Vasos lançados hoje" valor={num(t.vasos_hoje)} icon={Boxes} detalhe="no estoque de produção" testid="kpi-vasos" />
          <Kpi label="Para confirmar" valor={num(t.pendentes)} icon={Inbox} tom={t.pendentes > 0 ? "amber" : "neutro"}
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
        <CardHeader className="pb-3 flex-row items-start justify-between gap-3 space-y-0">
          <div>
            <CardTitle className="text-base">Impressoras</CardTitle>
            <p className="text-xs text-neutro-500 mt-1">Estado agora e números de hoje. Sem sinal = nada recebido há mais de 30 minutos.</p>
          </div>
          {!semDados && (
            <div className="hidden sm:flex flex-wrap justify-end gap-x-3 gap-y-1 text-xs text-neutro-500">
              <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-brand-600" />{t.imprimindo} imprimindo</span>
              <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-neutro-400" />{t.ociosas} livres</span>
              {t.com_problema > 0 && <span className="inline-flex items-center gap-1 text-red-700"><span className="h-2 w-2 rounded-full bg-red-600" />{t.com_problema} com problema</span>}
            </div>
          )}
        </CardHeader>
        <CardContent>
          <div className="grid gap-2.5 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6" data-testid="grade-impressoras">
            {painel.impressoras.map((i) => <CardImpressora key={i.id} i={i} agora={agora} />)}
          </div>
        </CardContent>
      </Card>

      {pend.length > 0 && (
        <Card className="shadow-none min-w-0 border-amber-200" data-testid="secao-pendentes">
          <CardHeader className="pb-1">
            <CardTitle className="text-base flex items-center gap-2"><Inbox className="h-4 w-4 text-amber-600" />Impressões para confirmar <span className="text-sm font-normal text-neutro-500">({pend.length})</span></CardTitle>
            <p className="text-xs text-neutro-500">Diga o que saiu de cada impressão. Com “Lembrar”, as próximas impressões do mesmo arquivo entram na produção sozinhas, e as que já estão aqui também.</p>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {pendVisiveis.map((imp, n) => <LinhaPendente key={imp.id} imp={imp} cad={cad} hoje={hoje} aoMudar={recarregar} indice={n} />)}
            </ul>
            {pend.length > PENDENTES_VISIVEIS && (
              <Button variant="outline" size="sm" className="mt-2" onClick={() => setTodasPend((x) => !x)}>
                {todasPend ? "Mostrar menos" : `Mostrar todas (${pend.length})`}
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {!semDados && (
        <Card className="shadow-none min-w-0">
          <CardHeader className="pb-3 flex-row items-start justify-between gap-3 space-y-0 flex-wrap">
            <div>
              <CardTitle className="text-base">Últimas impressões</CardTitle>
              <p className="text-xs text-neutro-500 mt-1">O que cada impressora fez e o que virou produção.</p>
            </div>
            <div className="inline-flex rounded-md border p-0.5 bg-neutro-50">
              {PERIODOS.map(([k, l]) => (
                <button key={k} type="button" onClick={() => setPeriodo(k)} data-testid={`periodo-${k}`}
                  className={`px-2.5 py-1 text-xs rounded font-medium ${periodo === k ? "bg-white shadow-sm text-brand-800" : "text-neutro-500 hover:text-neutro-800"}`}>{l}</button>
              ))}
            </div>
          </CardHeader>
          <CardContent>
            {!recentes ? <p className="text-sm text-neutro-500">Carregando...</p> : !recentes.length ? (
              <p className="text-sm text-neutro-500 py-6 text-center">Nenhuma impressão no período.</p>
            ) : (
              <div className="overflow-x-auto -mx-1 px-1">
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
            )}
            {lista.length > RECENTES_VISIVEIS && (
              <Button variant="outline" size="sm" className="mt-3" onClick={() => setTodasRec((x) => !x)} data-testid="mostrar-todas-impressoes">
                {todasRec ? "Mostrar menos" : `Mostrar todas (${lista.length})`}
              </Button>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
