import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, FileSpreadsheet, Search, Pencil, Eye, Trash2, Archive, Undo2, Landmark, CreditCard, PenLine, FolderOpen, AlertTriangle, Sparkles, Loader2, Paperclip, FileText, ListChecks, Package } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SkeletonKpis, SkeletonLinhas } from "@/components/ui/skeleton";
import { EstadoErro, EstadoVazio } from "@/components/Estado";
import { Contador } from "@/components/Contador";
import { PillSelect } from "@/components/PillSelect";
import { entrada } from "@/lib/movimento";
import { RevisarFila } from "./RevisarFila";
import { AnexosPainel } from "@/components/AnexosPainel";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DateField } from "@/components/DateField";
import { COR, brlC, brlCurto, Legenda } from "@/components/graficos";
import { useApi, useResource, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";
import { brl, dataBR, hojeISO } from "@/lib/format";
import { nomeMes, useTopoAoPaginar } from "@/telas/contabilidade/comum";
import { Paginacao, usePaginacao } from "@/components/Paginacao";

const ORIGEM = {
  banco: ["Extrato bancário", Landmark, "bg-brand-50 text-brand-800 border-brand-200"],
  cartao: ["Cartão de crédito", CreditCard, "bg-neutro-100 text-neutro-800 border-neutro-300"],
  manual: ["Cadastro manual", PenLine, "bg-card text-neutro-600 border-neutro-200"],
  abertura: ["Saldo de abertura", FolderOpen, "bg-amber-50 text-amber-800 border-amber-200"],
  nf: ["Nota fiscal (XML)", FileText, "bg-argila-50 text-argila-800 border-argila-200"],
};
const MOTIVOS = { venda: "Venda", descarte: "Descarte", perda: "Perda / roubo", doacao: "Doação" };
const TODOS = "__todos";
const numero = (t) => {
  const s = String(t ?? "").replace(/[R$\s]/g, "");
  if (!s) return 0;
  const n = s.includes(",") ? Number(s.replace(/\./g, "").replace(",", ".")) : Number(s);
  return Number.isFinite(n) ? n : 0;
};
const txt = (v) => (v ? String(v).replace(".", ",") : "");

// ---------- gráfico: custo × valor contábil, 12 meses para trás e 24 para frente ----------
function useLargura() {
  const ref = useRef(null);
  const [w, setW] = useState(600);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.floor(e.contentRect.width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

function GraficoValor({ serie, altura = 250 }) {
  const [ref, w] = useLargura();
  const [hover, setHover] = useState(null);
  const m = { t: 14, r: 12, b: 26, l: 66 };
  const iw = w - m.l - m.r;
  const ih = altura - m.t - m.b;
  const max = Math.max(1, ...serie.map((p) => p.custo));
  const passo = [1, 2, 2.5, 5, 10].map((k) => k * 10 ** Math.floor(Math.log10(max / 4))).find((p) => p * 4 >= max) || max / 4;
  const hi = passo * 4;
  const ticks = [0, 1, 2, 3, 4].map((i) => i * passo);
  const x = (i) => m.l + (serie.length <= 1 ? iw / 2 : (i / (serie.length - 1)) * iw);
  const y = (v) => m.t + ih - (v / hi) * ih;
  const iHoje = serie.findIndex((p) => p.futuro) - 1;
  const caminho = (k, de, ate) => serie.slice(de, ate + 1).map((p, j) => `${j ? "L" : "M"}${x(de + j).toFixed(1)},${y(p[k]).toFixed(1)}`).join("");
  const ult = serie.length - 1;
  const h = iHoje >= 0 ? iHoje : ult;
  const area = `${caminho("liquido", 0, h)}L${x(h)},${y(0)}L${x(0)},${y(0)}Z`;
  const passoX = Math.max(1, Math.ceil(serie.length / Math.max(2, Math.floor(iw / 62))));
  const mover = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    setHover(Math.min(ult, Math.max(0, Math.round(((e.clientX - r.left - m.l) / iw) * ult))));
  };
  return (
    <div ref={ref} className="relative w-full" data-testid="imob-grafico">
      <svg width={w} height={altura} onMouseMove={mover} onMouseLeave={() => setHover(null)} role="img" aria-label="Custo e valor contábil do imobilizado por mês">
        <defs>
          <linearGradient id="imob-grad" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor={COR.saldo} stopOpacity="0.25" /><stop offset="100%" stopColor={COR.saldo} stopOpacity="0.02" /></linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={m.l} x2={w - m.r} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#94979F" : COR.grade} strokeDasharray={t === 0 ? "" : "3 3"} />
            <text x={m.l - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize="11" fill={COR.eixo}>{brlCurto(t)}</text>
          </g>
        ))}
        {serie.map((p, i) => (i % passoX === 0 && ult - i >= passoX * 0.5) || i === ult ? <text key={p.mes} x={x(i)} y={altura - 8} textAnchor={i === 0 ? "start" : i === ult ? "end" : "middle"} fontSize="11" fill={COR.eixo}>{nomeMes(p.mes)}</text> : null)}
        {iHoje >= 0 && (
          <g>
            <rect x={x(iHoje)} y={m.t} width={x(ult) - x(iHoje)} height={ih} fill="#F7F6F3" />
            <line x1={x(iHoje)} x2={x(iHoje)} y1={m.t} y2={m.t + ih} stroke="#94979F" strokeDasharray="4 3" />
            <text x={x(iHoje) + 6} y={m.t + 12} fontSize="10.5" fill={COR.eixo}>projeção →</text>
          </g>
        )}
        <path d={area} fill="url(#imob-grad)" />
        <path d={caminho("custo", 0, h)} fill="none" stroke="#94979F" strokeWidth="2" />
        <path d={caminho("liquido", 0, h)} fill="none" stroke={COR.saldo} strokeWidth="2.5" strokeLinejoin="round" />
        {iHoje >= 0 && <path d={caminho("custo", h, ult)} fill="none" stroke="#94979F" strokeWidth="2" strokeDasharray="5 4" />}
        {iHoje >= 0 && <path d={caminho("liquido", h, ult)} fill="none" stroke={COR.saldo} strokeWidth="2.5" strokeDasharray="5 4" />}
        {hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={m.t} y2={m.t + ih} stroke="#94979F" />
            <circle cx={x(hover)} cy={y(serie[hover].custo)} r="4" fill="#94979F" stroke="#fff" strokeWidth="2" />
            <circle cx={x(hover)} cy={y(serie[hover].liquido)} r="4.5" fill={COR.saldo} stroke="#fff" strokeWidth="2" />
          </g>
        )}
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute z-10 rounded-md border bg-popover px-3 py-2 text-xs shadow-sm whitespace-nowrap"
          style={{ left: x(hover) > w - 200 ? undefined : x(hover) + 12, right: x(hover) > w - 200 ? w - x(hover) + 12 : undefined, top: 8 }}>
          <div className="font-medium mb-1">{nomeMes(serie[hover].mes)}{serie[hover].futuro ? " · projeção" : ""}</div>
          <div className="flex justify-between gap-4"><span className="text-neutro-500">Custo dos bens</span><b className="tnum">{brlC(serie[hover].custo)}</b></div>
          <div className="flex justify-between gap-4"><span className="text-neutro-500">Valor contábil</span><b className="tnum">{brlC(serie[hover].liquido)}</b></div>
          <div className="flex justify-between gap-4 border-t mt-1 pt-1"><span className="text-neutro-500">Depreciação do mês</span><b className="tnum">{brlC(serie[hover].depreciacao)}</b></div>
        </div>
      )}
    </div>
  );
}

const Kpi = ({ titulo, valor, sub, destaque, cor = "text-neutro-900" }) => (
  <div className={`rounded-xl border px-4 py-3 ${destaque ? "bg-neutro-900 border-neutro-900" : "bg-card"}`}>
    <div className={`text-[11px] font-semibold uppercase tracking-wide ${destaque ? "text-neutro-300" : "text-neutro-500"}`}>{titulo}</div>
    <div className={`mt-1 text-xl font-semibold tnum ${destaque ? "text-white" : cor}`}>{valor}</div>
    {sub && <div className={`text-xs mt-0.5 ${destaque ? "text-neutro-300" : "text-neutro-500"}`}>{sub}</div>}
  </div>
);

/** Bateria da vida útil: cheia quando o bem é novo, vazia quando já foi todo depreciado. */
function Bateria({ dep, baixado }) {
  const resta = Math.max(0, Math.min(100, 100 - (dep.percentual || 0)));
  const meses = Math.max(0, dep.meses_total - dep.meses);
  const cor = baixado || resta <= 0 ? "bg-neutro-300" : resta < 20 ? "bg-red-500" : resta < 50 ? "bg-amber-400" : "bg-green-500";
  const txt = baixado ? "baixado" : meses <= 0 ? "vida útil esgotada" : meses >= 24 ? `restam ${String(Math.round(meses / 1.2) / 10).replace(".", ",")} anos` : `restam ${meses} ${meses === 1 ? "mês" : "meses"}`;
  return (
    <div className="flex items-center gap-2" title={`${Math.round(resta)}% da vida útil restante · ${dep.meses}/${dep.meses_total} meses`} data-testid="imob-bateria">
      <span className="relative inline-flex h-4 w-9 shrink-0 rounded-[5px] border-2 border-neutro-300 p-[1px]">
        <span className={`block h-full rounded-[2px] transition-[width] duration-700 ${cor}`} style={{ width: `${resta}%` }} />
        <span className="absolute -right-[5px] top-1/2 h-1.5 w-[3px] -translate-y-1/2 rounded-r-sm bg-neutro-300" />
      </span>
      <span className="text-[11px] text-neutro-600 whitespace-nowrap">{txt}</span>
    </div>
  );
}

/** Selos secundários (nota, NF-e, patrimônio) recolhidos num "+N" que abre ao passar o mouse ou tocar. */
function MaisSelos({ selos }) {
  const [aberto, setAberto] = useState(false);
  if (!selos.length) return null;
  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger asChild>
        <button type="button" onMouseEnter={() => setAberto(true)} onMouseLeave={() => setAberto(false)} data-testid="imob-mais-selos"
          className="rounded-full border border-neutro-200 bg-neutro-50 px-1.5 text-[10px] font-semibold text-neutro-500 hover:bg-neutro-100">+{selos.length}</button>
      </PopoverTrigger>
      <PopoverContent side="top" align="start" className="w-auto max-w-[18rem] p-2" onMouseEnter={() => setAberto(true)} onMouseLeave={() => setAberto(false)}>
        <div className="flex flex-wrap gap-1">{selos}</div>
      </PopoverContent>
    </Popover>
  );
}

const Barra = ({ pct, cor = COR.saldo }) => (
  <div className="h-1.5 w-full rounded-full bg-neutro-100 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: cor }} /></div>
);

const C = ({ label, children, className = "", dica }) => (
  <div className={`space-y-1.5 ${className}`}>
    <Label className="text-xs text-neutro-600">{label}</Label>{children}
    {dica && <p className="text-[11px] text-neutro-500">{dica}</p>}
  </div>
);

// ---------- cadastro / edição ----------
function BemDialog({ bem, contas, onClose, onSaved }) {
  const api = useApi();
  const podeEditar = useEdicao();
  const novo = !bem.id;
  const manual = novo || bem.origem === "manual";
  const [f, setF] = useState({
    descricao: bem.descricao || "", conta: bem.conta || contas[0]?.codigo || "1.2.3.01", valor: txt(bem.valor), data_aquisicao: bem.data_aquisicao || hojeISO(),
    vida_util_anos: txt(bem.vida_util_anos || contas.find((c) => c.codigo === (bem.conta || "1.2.3.01"))?.vida || 10), valor_residual: txt(bem.valor_residual),
    fornecedor: bem.fornecedor || "", nota_fiscal: bem.nota_fiscal || "", numero_patrimonio: bem.numero_patrimonio || "", localizacao: bem.localizacao || "",
    observacao: bem.observacao || "", contrapartida: bem.contrapartida || "abertura",
  });
  const [salvando, setSalvando] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e?.target ? e.target.value : e });
  const valor = manual ? numero(f.valor) : bem.valor;
  const vida = numero(f.vida_util_anos);
  const residual = numero(f.valor_residual);
  const mensal = vida > 0 ? Math.max(0, (valor - residual) / (vida * 12)) : 0;
  const valido = f.descricao.trim() && valor > 0 && vida > 0 && residual < valor && f.data_aquisicao;
  const fim = useMemo(() => {
    if (!f.data_aquisicao || !vida) return "";
    const d = new Date(`${f.data_aquisicao}T12:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() + Math.round(vida * 12));
    return d.toISOString().slice(0, 7);
  }, [f.data_aquisicao, vida]);
  const trocarConta = (v) => {
    const vidaPadrao = contas.find((c) => c.codigo === v)?.vida;
    setF({ ...f, conta: v, vida_util_anos: vidaPadrao ? String(vidaPadrao) : f.vida_util_anos });
  };
  const salvar = async () => {
    setSalvando(true);
    try {
      const body = { ...f, vida_util_anos: vida, valor_residual: residual, ...(manual ? { valor, data_aquisicao: f.data_aquisicao } : {}) };
      if (novo) await api("post", "/contabil/imobilizado", body); else await api("put", `/contabil/imobilizado/${bem.id}`, body);
      toast.success(novo ? "Bem cadastrado" : "Bem atualizado");
      onSaved();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setSalvando(false);
    }
  };
  const O = ORIGEM[bem.origem || "manual"];
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto" data-testid="imob-dialog">
        <DialogHeader>
          <DialogTitle>{novo ? "Novo bem do imobilizado" : podeEditar ? "Editar bem" : "Detalhes do bem"}</DialogTitle>
          <DialogDescription>
            {manual ? "Para bens comprados fora do extrato/cartão (ex.: já eram da empresa ou o sócio pagou)." : <>Identificado no <b>{O[0].toLowerCase()}</b>: {bem.origem_descricao} · {dataBR(bem.data_aquisicao)} · {brl(bem.valor)}. Valor e data vêm do pagamento.</>}
          </DialogDescription>
        </DialogHeader>
        {/* só visualização: o fieldset desabilita todos os campos de uma vez */}
        <fieldset disabled={!podeEditar} className="grid grid-cols-2 gap-3 min-w-0">
          <C label="Nome do bem" className="col-span-2"><Input value={f.descricao} onChange={set("descricao")} placeholder="Ex.: Impressora 3D Bambu Lab A1 Mini" data-testid="imob-descricao" /></C>
          <C label="Tipo de bem (conta contábil)">
            <Select value={f.conta} onValueChange={trocarConta}>
              <SelectTrigger data-testid="imob-conta"><SelectValue /></SelectTrigger>
              <SelectContent>{contas.map((c) => <SelectItem key={c.codigo} value={c.codigo}>{c.codigo} · {c.nome}</SelectItem>)}</SelectContent>
            </Select>
          </C>
          <C label="Vida útil (anos)" dica={`Padrão da Receita para este tipo: ${contas.find((c) => c.codigo === f.conta)?.vida || 10} anos`}>
            <Input inputMode="decimal" value={f.vida_util_anos} onChange={set("vida_util_anos")} data-testid="imob-vida" />
          </C>
          {manual && (
            <>
              <C label="Valor de aquisição (R$)"><Input inputMode="decimal" value={f.valor} onChange={set("valor")} placeholder="0,00" data-testid="imob-valor" /></C>
              <C label="Data de aquisição"><DateField value={f.data_aquisicao} onChange={set("data_aquisicao")} clearable={false} testid="imob-data" /></C>
              <C label="Como foi pago?" className="col-span-2">
                <Select value={f.contrapartida} onValueChange={set("contrapartida")}>
                  <SelectTrigger data-testid="imob-contrapartida"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="abertura">Já era da empresa antes do início da contabilidade</SelectItem>
                    <SelectItem value="socio">O sócio pagou do próprio bolso (a empresa deve ao sócio)</SelectItem>
                    <SelectItem value="fornecedor">Ainda vou pagar ao fornecedor</SelectItem>
                  </SelectContent>
                </Select>
              </C>
            </>
          )}
          <C label="Valor residual (R$, opcional)" dica="Quanto o bem ainda deve valer no fim da vida útil. Normalmente zero."><Input inputMode="decimal" value={f.valor_residual} onChange={set("valor_residual")} placeholder="0,00" /></C>
          <C label="Nº de patrimônio (etiqueta)"><Input value={f.numero_patrimonio} onChange={set("numero_patrimonio")} placeholder="Ex.: FH-001" /></C>
          <C label="Fornecedor"><Input value={f.fornecedor} onChange={set("fornecedor")} /></C>
          <C label="Nota fiscal"><Input value={f.nota_fiscal} onChange={set("nota_fiscal")} placeholder="Nº da NF" /></C>
          <C label="Onde está" className="col-span-2"><Input value={f.localizacao} onChange={set("localizacao")} placeholder="Ex.: Produção – bancada 2" /></C>
          <C label="Observação" className="col-span-2"><Input value={f.observacao} onChange={set("observacao")} /></C>
        </fieldset>
        {valido && (
          <div className="rounded-lg border bg-neutro-50 px-4 py-3 grid grid-cols-3 gap-3 text-center text-sm">
            <div><div className="text-[11px] uppercase tracking-wide text-neutro-500">Depreciação mensal</div><div className="font-semibold tnum">{brl(mensal)}</div></div>
            <div><div className="text-[11px] uppercase tracking-wide text-neutro-500">Taxa ao ano</div><div className="font-semibold tnum">{(100 / vida).toFixed(1).replace(".", ",")}%</div></div>
            <div><div className="text-[11px] uppercase tracking-wide text-neutro-500">Totalmente depreciado em</div><div className="font-semibold">{fim ? nomeMes(fim) : "—"}</div></div>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{podeEditar ? "Cancelar" : "Fechar"}</Button>
          {podeEditar && <Button onClick={salvar} disabled={!valido || salvando} data-testid="imob-salvar">{salvando && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}{novo ? "Cadastrar bem" : "Salvar"}</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function BaixaDialog({ bem, onClose, onSaved }) {
  const api = useApi();
  const [f, setF] = useState({ data_baixa: hojeISO(), motivo_baixa: "venda", valor_baixa: "" });
  const salvar = async () => {
    try {
      await api("post", `/contabil/imobilizado/${bem.id}/baixa`, { ...f, valor_baixa: f.motivo_baixa === "venda" ? numero(f.valor_baixa) : 0 });
      toast.success("Baixa registrada");
      onSaved();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-md" data-testid="imob-baixa-dialog">
        <DialogHeader>
          <DialogTitle className="pr-6">Dar baixa: {bem.descricao}</DialogTitle>
          <DialogDescription>Use quando o bem foi vendido, descartado, perdido ou doado. Ele para de depreciar e sai do balanço; o valor contábil restante ({brl(bem.dep.liquido)}) vira "Baixa de imobilizado" no resultado.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <C label="Data da baixa"><DateField value={f.data_baixa} onChange={(v) => setF({ ...f, data_baixa: v })} clearable={false} /></C>
          <C label="Motivo">
            <Select value={f.motivo_baixa} onValueChange={(v) => setF({ ...f, motivo_baixa: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(MOTIVOS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
            </Select>
          </C>
          {f.motivo_baixa === "venda" && <C label="Valor recebido na venda (R$)" className="col-span-2" dica={'Quando o dinheiro entrar no banco, classifique o recebimento numa categoria ligada à conta "8.1.02 Ganho na venda de imobilizado".'}><Input inputMode="decimal" value={f.valor_baixa} onChange={(e) => setF({ ...f, valor_baixa: e.target.value })} placeholder="0,00" /></C>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={salvar} className="bg-amber-600 hover:bg-amber-700" data-testid="imob-baixa-salvar">Registrar baixa</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function NotasDialog({ bem, onClose, onChange }) {
  const podeEditar = useEdicao();
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="imob-notas-dialog">
        <DialogHeader>
          <DialogTitle className="pr-6">Nota fiscal e documentos · {bem.descricao}</DialogTitle>
          <DialogDescription>Aquisição em {dataBR(bem.data_aquisicao)} · {brl(bem.valor)}.{podeEditar && " Anexe a nota fiscal de compra (PDF ou XML), garantia, manual ou foto do bem."}</DialogDescription>
        </DialogHeader>
        <AnexosPainel caminho={`/contabil/imobilizado/${bem.id}`} origem="imobilizado" tipoInicial="nota" aceitaXmlImagem onChange={onChange} />
      </DialogContent>
    </Dialog>
  );
}

// ---------- tela ----------
export default function Imobilizado() {
  const api = useApi();
  const podeEditar = useEdicao();
  const { data, error, reload } = useResource("/contabil/imobilizado");
  const [fila, setFila] = useState(null);
  const [busca, setBusca] = useState("");
  const [tipo, setTipo] = useState(TODOS);
  const [situacao, setSituacao] = useState("ativo");
  const [editar, setEditar] = useState(null);
  const [baixa, setBaixa] = useState(null);
  const [excluir, setExcluir] = useState(null);
  const [notas, setNotas] = useState(null);
  const avisou = useRef(false);
  useEffect(() => {
    if (data?.novos && !avisou.current) { avisou.current = true; toast.success(`${data.novos} bem(ns) novo(s) identificado(s) nos pagamentos classificados como imobilizado`); }
  }, [data]);

  const itens = data?.itens || [];
  const r = data?.resumo;
  const lista = useMemo(() => {
    const t = busca.trim().toLowerCase();
    return itens.filter((i) =>
      (tipo === TODOS || i.conta === tipo) &&
      (situacao === TODOS || (situacao === "revisar" ? !i.editado && i.situacao === "ativo" : i.situacao === situacao)) &&
      (!t || [i.descricao, i.fornecedor, i.numero_patrimonio, i.localizacao, i.origem_descricao, i.nota_fiscal].some((x) => (x || "").toLowerCase().includes(t))));
  }, [itens, busca, tipo, situacao]);
  const pag = usePaginacao(lista, { chave: "contab.imobilizado", padrao: 25 });
  const topo = useTopoAoPaginar(pag.pagina);

  const desfazerBaixa = async (b) => {
    try { await api("delete", `/contabil/imobilizado/${b.id}/baixa`); toast.success("Baixa desfeita"); reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  const apagar = async () => {
    try { const r = await api("delete", `/contabil/imobilizado/${excluir.id}`); toast.success(r?.pagamento_continua ? "Bem excluído. O pagamento continua classificado como imobilizado — se não for, troque a categoria dele." : "Bem excluído"); setExcluir(null); reload(); } catch (e) { toast.error(errMsg(e)); setExcluir(null); }
  };

  if (error && !data) return <EstadoErro erro={error} onTentar={reload} />;
  if (!data) return <div className="space-y-5"><SkeletonKpis n={5} /><SkeletonLinhas n={6} colunas={5} /></div>;
  const pctMedio = r.custo ? (r.acumulada / r.custo) * 100 : 0;
  const aRevisar = itens.filter((i) => !i.editado && i.situacao === "ativo" && i.origem !== "abertura");
  const abrirFila = () => setFila(aRevisar);

  // selos: os importantes ficam à vista; os secundários vão para o "+N"
  const selosDe = (b) => {
    const [rot, Icone, cor] = ORIGEM[b.origem] || ORIGEM.manual;
    const baixado = b.situacao === "baixado";
    const principais = [
      <Badge key="o" variant="outline" className={`gap-1 px-1.5 py-0 text-[10px] ${cor}`} title={b.origem_descricao || rot}><Icone className="h-3 w-3" />{rot}</Badge>,
      !b.editado && !baixado && <Badge key="r" variant="outline" className="px-1.5 py-0 text-[10px] bg-amber-50 text-amber-800 border-amber-200">revisar</Badge>,
      b.origem_removida && <Badge key="x" variant="outline" className="gap-1 px-1.5 py-0 text-[10px] bg-red-50 text-red-700 border-red-200" title="O pagamento de origem não está mais classificado como imobilizado"><AlertTriangle className="h-3 w-3" />pagamento reclassificado</Badge>,
      baixado && <Badge key="b" variant="outline" className="px-1.5 py-0 text-[10px] bg-neutro-100">Baixado em {dataBR(b.data_baixa)} · {MOTIVOS[b.motivo_baixa] || ""}</Badge>,
    ].filter(Boolean);
    const secundarios = [
      !b.anexos_qtd && b.origem !== "abertura" && !baixado && <Badge key="n" variant="outline" className="px-1.5 py-0 text-[10px] bg-neutro-50 text-neutro-500" title="Nenhuma nota fiscal anexada">sem nota</Badge>,
      b.nf_chave && b.origem !== "nf" && <Badge key="nf" variant="outline" className="gap-1 px-1.5 py-0 text-[10px] bg-green-50 text-green-800 border-green-200" title="Nota fiscal importada e ligada ao pagamento"><FileText className="h-3 w-3" />NF-e {b.nota_fiscal}</Badge>,
      b.numero_patrimonio && <Badge key="p" variant="outline" className="px-1.5 py-0 text-[10px]">{b.numero_patrimonio}</Badge>,
    ].filter(Boolean);
    return <>{principais}<MaisSelos selos={secundarios} /></>;
  };

  // botões de cada bem (os mesmos na tabela e nos cartões do celular); testids só na tabela
  const acoes = (b, comTestid) => {
    const baixado = b.situacao === "baixado";
    const t = (id) => (comTestid ? id : undefined);
    if (b.origem === "abertura") return <span className="text-[11px] text-neutro-400" title="Este bem foi cadastrado em Saldos de abertura">em Saldos de abertura</span>;
    return (
      <>
        {(podeEditar || b.anexos_qtd > 0) && <Button variant="ghost" size="sm" className={`h-8 px-2 ${b.anexos_qtd ? "text-brand-700" : "text-neutro-400 hover:text-neutro-700"}`}
          title={b.anexos_qtd ? `${b.anexos_qtd} documento(s) anexado(s)` : "Anexar nota fiscal (PDF, XML ou imagem)"} onClick={() => setNotas(b)} data-testid={t(`imob-notas-${b.id}`)}>
          <Paperclip className="h-4 w-4" />{b.anexos_qtd > 0 && <span className="ml-0.5 text-xs font-semibold tnum">{b.anexos_qtd}</span>}
        </Button>}
        <Button variant="ghost" size="icon" className="h-8 w-8" title={podeEditar ? "Editar" : "Ver detalhes"} onClick={() => setEditar(b)} data-testid={t(`imob-editar-${b.id}`)}>{podeEditar ? <Pencil className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</Button>
        {podeEditar && <>
          {baixado
            ? <Button variant="ghost" size="icon" className="h-8 w-8" title="Desfazer baixa" onClick={() => desfazerBaixa(b)}><Undo2 className="h-4 w-4" /></Button>
            : <Button variant="ghost" size="icon" className="h-8 w-8 text-neutro-500 hover:text-amber-700" title="Dar baixa (venda, descarte, perda)" onClick={() => setBaixa(b)} data-testid={t(`imob-baixa-${b.id}`)}><Archive className="h-4 w-4" /></Button>}
          <Button variant="ghost" size="icon" className="h-8 w-8 text-neutro-500 hover:text-red-600" title="Excluir este bem" onClick={() => setExcluir(b)} data-testid={t(`imob-excluir-${b.id}`)}><Trash2 className="h-4 w-4" /></Button>
        </>}
      </>
    );
  };

  return (
    <div className="space-y-5" data-testid="imobilizado">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-neutro-500 max-w-3xl">Os bens aparecem aqui sozinhos quando um pagamento do <b>extrato</b> ou uma compra no <b>cartão</b> é classificada numa categoria de imobilizado. Confira o nome, o tipo e a vida útil de cada um. A depreciação vai para o DRE e o balancete automaticamente.</p>
        <div className="flex gap-2">
          <Button variant="outline" asChild><a href="/api/contabil/imobilizado/exportar.xlsx"><FileSpreadsheet className="h-4 w-4 mr-1.5 text-brand-700" />Exportar Excel</a></Button>
          {podeEditar && <Button onClick={() => setEditar({})} data-testid="imob-novo"><Plus className="h-4 w-4 mr-1.5" />Novo bem</Button>}
        </div>
      </div>

      {r.revisar > 0 && (
        <div className="w-full flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 animate-in fade-in slide-in-from-top-2 duration-500">
          <Sparkles className="h-5 w-5 text-amber-600 shrink-0" />
          <span className="flex-1 min-w-[14rem] text-sm text-amber-900"><b>{r.revisar} bem(ns) identificado(s) automaticamente</b> nos pagamentos.{podeEditar && " Confira o nome, o tipo e a vida útil. Depois de confirmado, some deste aviso."}</span>
          <button type="button" onClick={() => setSituacao("revisar")} className="text-xs font-medium text-amber-800 underline shrink-0" data-testid="imob-revisar">ver quais</button>
          {podeEditar && aRevisar.length > 0 && (
            <Button size="sm" onClick={abrirFila} className="bg-amber-600 hover:bg-amber-700 shrink-0" data-testid="imob-revisar-fila"><ListChecks className="h-4 w-4" />Revisar em fila</Button>
          )}
        </div>
      )}

      <div className="grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
        <Kpi destaque titulo="Valor contábil hoje" valor={<Contador valor={r.liquido} formato={brl} />} sub="custo − depreciação acumulada" />
        <Kpi titulo="Custo de aquisição" valor={<Contador valor={r.custo} formato={brl} />} sub={`${r.qtd} bem(ns) em uso`} />
        <Kpi titulo="Depreciação acumulada" valor={<Contador valor={r.acumulada} formato={brl} />} sub={`${pctMedio.toFixed(1).replace(".", ",")}% do custo já depreciado`} />
        <Kpi titulo="Depreciação por mês" valor={<Contador valor={r.mensal} formato={brl} />} sub={`≈ ${brl(r.mensal * 12)} por ano no DRE`} />
        <Kpi titulo="Situação" valor={`${r.qtd} em uso`} sub={`${r.totalmente_depreciados} totalmente depreciado(s) · ${r.baixados} baixado(s)`} />
      </div>

      {itens.length > 0 && (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
          <Card className="shadow-none p-4 min-w-0">
            <div className="flex flex-wrap items-start justify-between gap-2 mb-1">
              <div>
                <h3 className="text-sm font-semibold text-neutro-900">Valor dos bens ao longo do tempo</h3>
                <p className="text-xs text-neutro-500">Últimos 12 meses e projeção dos próximos 24, só com os bens de hoje.</p>
              </div>
              <Legenda itens={[["Valor contábil", COR.saldo], ["Custo dos bens", "#94979F"]]} />
            </div>
            <GraficoValor serie={data.serie} />
          </Card>
          <Card className="shadow-none p-4 min-w-0">
            <h3 className="text-sm font-semibold text-neutro-900">Por tipo de bem</h3>
            <p className="text-xs text-neutro-500 mb-3">Valor contábil sobre o custo · clique para filtrar</p>
            <div className="space-y-3">
              {data.grupos.map((g) => (
                <button key={g.conta} type="button" onClick={() => setTipo(tipo === g.conta ? TODOS : g.conta)} className={`w-full text-left rounded-lg p-2 -m-2 hover:bg-neutro-50 ${tipo === g.conta ? "bg-neutro-50 ring-1 ring-neutro-200" : ""}`}>
                  <div className="flex justify-between gap-2 text-sm">
                    <span className="font-medium text-neutro-800">{g.nome} <span className="text-xs font-normal text-neutro-500">· {g.qtd} · {g.vida} anos</span></span>
                    <span className="tnum font-semibold">{brl(g.liquido)}</span>
                  </div>
                  <div className="mt-1.5"><Barra pct={g.custo ? (g.liquido / g.custo) * 100 : 0} /></div>
                  <div className="mt-1 text-[11px] text-neutro-500 tnum">custo {brl(g.custo)} · {g.custo ? Math.round((1 - g.liquido / g.custo) * 100) : 0}% depreciado</div>
                </button>
              ))}
              {data.grupos.length === 0 && <EstadoVazio compacto icone={Package} titulo="Nenhum bem em uso" />}
            </div>
          </Card>
        </div>
      )}

      <div ref={topo} className="flex flex-wrap items-end gap-3 scroll-mt-20">
        <div className="relative w-full sm:w-72"><Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutro-400" /><Input className="pl-9 bg-card" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar bem, fornecedor, patrimônio..." /></div>
        <Select value={tipo} onValueChange={setTipo}>
          <SelectTrigger className="w-full sm:w-60 bg-card"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value={TODOS}>Todos os tipos</SelectItem>{data.contas.map((c) => <SelectItem key={c.codigo} value={c.codigo}>{c.nome}</SelectItem>)}</SelectContent>
        </Select>
        <PillSelect tamanho="sm" rotulo="Situação" testid="imob-situacao" valor={situacao} onChange={setSituacao} className="w-full sm:w-[22rem]"
          opcoes={[{ valor: "ativo", label: "Em uso" }, { valor: "revisar", label: "A revisar" }, { valor: "baixado", label: "Baixados" }, { valor: TODOS, label: "Todos" }]} />
        <span className="ml-auto text-xs text-neutro-500">{lista.length} bem(ns)</span>
      </div>

      {lista.length === 0 && (
        <Card className="shadow-none sm:hidden">
          <EstadoVazio compacto icone={Package} titulo={itens.length ? "Nenhum bem neste filtro" : "Nenhum bem ainda"}
            texto={itens.length ? "Troque a situação ou o tipo." : 'Classifique um pagamento numa categoria de imobilizado (ex.: "Imobilizado - Impressora 3D").'} />
        </Card>
      )}
      {/* celular: um cartão por bem */}
      <ul className="sm:hidden space-y-2" data-testid="imob-cartoes">
        {pag.visiveis.map((b, i) => {
          const e = entrada(i, { passo: 40, limite: 12 });
          return (
            <li key={b.id} className={`rounded-2xl border bg-card p-3 ${b.situacao === "baixado" ? "opacity-60" : ""} ${e.className}`} style={e.style} data-testid={`imob-cartao-${b.id}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-neutro-900">{b.descricao}</div>
                  <div className="text-[11px] text-neutro-500">{b.conta_nome} · {dataBR(b.data_aquisicao)} · custo {brl(b.valor)}</div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-semibold tnum text-neutro-900">{brl(b.dep.liquido)}</div>
                  <div className="text-[10.5px] text-neutro-500">valor contábil</div>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1">{selosDe(b)}</div>
              <div className="mt-2 flex items-center justify-between gap-2">
                <Bateria dep={b.dep} baixado={b.situacao === "baixado"} />
                <div className="flex items-center">{acoes(b, false)}</div>
              </div>
            </li>
          );
        })}
      </ul>

      <Card className="shadow-none overflow-x-auto hidden sm:block">
        <Table className="min-w-[980px]" data-testid="imob-tabela">
          <TableHeader><TableRow className="bg-neutro-50 [&>th]:text-[11px] [&>th]:font-semibold [&>th]:uppercase [&>th]:tracking-wide [&>th]:text-neutro-500">
            <TableHead>Bem</TableHead><TableHead className="w-[150px]">Tipo</TableHead><TableHead className="w-[96px]">Aquisição</TableHead>
            <TableHead className="w-[110px] text-right">Custo</TableHead><TableHead className="w-[170px]">Depreciado</TableHead>
            <TableHead className="w-[120px] text-right">Valor contábil</TableHead><TableHead className="w-[100px] text-right">Por mês</TableHead><TableHead className="w-[150px]" />
          </TableRow></TableHeader>
          <TableBody>
            {lista.length === 0 && (
              <TableRow><TableCell colSpan={8}>
                <EstadoVazio compacto icone={Package} titulo={itens.length ? "Nenhum bem neste filtro" : "Nenhum bem ainda"}
                  texto={itens.length ? "Troque a situação ou o tipo." : <>Classifique um pagamento numa categoria de imobilizado (ex.: "Imobilizado - Impressora 3D"){podeEditar && <> ou clique em <b>Novo bem</b></>}.</>} />
              </TableCell></TableRow>
            )}
            {pag.visiveis.map((b) => {
              const baixado = b.situacao === "baixado";
              const pct = b.dep.percentual;
              return (
                <TableRow key={b.id} className={baixado ? "opacity-60" : undefined} data-testid={`imob-linha-${b.id}`}>
                  <TableCell className="align-top">
                    <div className="text-[13px] font-medium text-neutro-900">{b.descricao}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-1">{selosDe(b)}</div>
                    {(b.localizacao || b.fornecedor) && <div className="mt-1 text-[11px] text-neutro-500">{[b.fornecedor, b.localizacao].filter(Boolean).join(" · ")}</div>}
                  </TableCell>
                  <TableCell className="align-top text-[12.5px] text-neutro-700">{b.conta_nome}<div className="text-[11px] text-neutro-500">{String(b.vida_util_anos).replace(".", ",")} anos</div></TableCell>
                  <TableCell className="align-top tnum text-[12.5px]">{dataBR(b.data_aquisicao)}</TableCell>
                  <TableCell className="align-top text-right tnum text-[12.5px]">{brl(b.valor)}</TableCell>
                  <TableCell className="align-top">
                    <div className="flex items-center justify-between text-[11px] text-neutro-500 tnum mb-1"><span>{brl(b.dep.acumulada)}</span><span>{String(pct).replace(".", ",")}%</span></div>
                    <Bateria dep={b.dep} baixado={baixado} />
                    <div className="mt-1 text-[10.5px] text-neutro-400">{b.dep.meses}/{b.dep.meses_total} meses · até {nomeMes(b.dep.fim)}</div>
                  </TableCell>
                  <TableCell className="align-top text-right tnum text-[13px] font-semibold text-neutro-900">{brl(b.dep.liquido)}</TableCell>
                  <TableCell className="align-top text-right tnum text-[12.5px] text-neutro-600">{b.dep.meses < b.dep.meses_total && !baixado ? brl(b.dep.mensal) : "—"}</TableCell>
                  <TableCell className="align-top text-right whitespace-nowrap">{acoes(b, true)}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>
      <Paginacao pag={pag} rotulo="bens" testid="imob-paginacao" />

      {podeEditar && fila && <RevisarFila bens={fila} contas={data.contas} origens={ORIGEM} onClose={(feitos) => { setFila(null); if (feitos) { toast.success(`${feitos} bem(ns) revisado(s)`); reload(); } }} />}
      {editar && <BemDialog bem={editar} contas={data.contas} onClose={() => setEditar(null)} onSaved={() => { setEditar(null); reload(); }} />}
      {notas && <NotasDialog bem={notas} onClose={() => { setNotas(null); reload(); }} onChange={reload} />}
      {podeEditar && baixa && <BaixaDialog bem={baixa} onClose={() => setBaixa(null)} onSaved={() => { setBaixa(null); reload(); }} />}
      {podeEditar && excluir && (
        <AlertDialog open onOpenChange={() => setExcluir(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Deseja mesmo excluir este bem?</AlertDialogTitle>
              <AlertDialogDescription asChild>
                <div className="space-y-2 text-sm text-neutro-600">
                  <p><b className="text-neutro-900">{excluir.descricao}</b> · {brl(excluir.valor)} · aquisição {dataBR(excluir.data_aquisicao)}</p>
                  <p>Isso <b>muda a contabilidade</b>: o bem sai do balanço e a depreciação dele deixa de ser lançada no DRE. Os anexos dele também são apagados.</p>
                  <p>Se o bem foi <b>vendido, descartado ou perdido</b>, use <b>Dar baixa</b> em vez de excluir.</p>
                  {(excluir.origem === "banco" || excluir.origem === "cartao") && !excluir.origem_removida && <p className="text-amber-800">O pagamento de origem ainda está classificado como imobilizado. Se não era um bem, troque também a categoria dele no extrato/cartão.</p>}
                </div>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction onClick={apagar} className="bg-red-600 hover:bg-red-700" data-testid="imob-excluir-confirmar">Sim, excluir o bem</AlertDialogAction></AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}
