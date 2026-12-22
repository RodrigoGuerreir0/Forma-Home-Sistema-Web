"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Plus, Trash2, ShieldCheck, Eye, EyeOff, Pencil, Copy, Sparkles, Undo2, Check, ChevronLeft, ChevronUp, UserCog, Paintbrush,
  LayoutDashboard, Boxes, Package, PackageMinus, History, Printer, TrendingUp, Landmark, BookOpenCheck, FileText, Users, ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useApi, useResource, errMsg } from "@/lib/api";
import { useSessao } from "@/lib/sessao";
import { Paginacao, usePaginacao } from "@/components/Paginacao";
import { useTopoAoPaginar } from "@/telas/contabilidade/comum";
import { AREAS, TODAS_CHAVES } from "@/lib/permissoes";

// ---------- níveis e aparência ----------

const NIVEIS = ["nenhum", "ver", "editar"];
const N = {
  nenhum: { label: "Não vê", curto: "não vê", icon: EyeOff, quadro: "bg-neutro-200", pincel: "text-neutro-700", ficha: "bg-white border-neutro-200 text-neutro-400 hover:border-neutro-300", icone: "bg-neutro-100 text-neutro-400" },
  ver: { label: "Ver", curto: "só vê", icon: Eye, quadro: "bg-brand-500", pincel: "text-white", ficha: "bg-brand-50 border-brand-200 text-brand-900 hover:border-brand-300", icone: "bg-brand-600 text-white" },
  editar: { label: "Editar", curto: "edita", icon: Pencil, quadro: "bg-green-500", pincel: "text-white", ficha: "bg-green-50 border-green-200 text-green-900 hover:border-green-300", icone: "bg-green-600 text-white" },
};
const FUNDO_PINCEL = { nenhum: "bg-white shadow-sm", ver: "bg-brand-600 shadow-sm shadow-brand-600/30", editar: "bg-green-600 shadow-sm shadow-green-600/30" };
const PESO = { nenhum: 0, ver: 1, editar: 2 };

const ICONES = {
  dashboard: LayoutDashboard, insumos: Boxes, produtos: Package, baixa: PackageMinus, movimentacoes: History, producao: Printer,
  vendas: TrendingUp, financeiro: Landmark, contabilidade: BookOpenCheck, fiscal: FileText,
};

// perfis prontos: ponto de partida, o administrador ajusta depois
const de = (ids, nivel) => Object.fromEntries(AREAS.filter((a) => ids.includes(a.id)).flatMap((a) => a.abas.map((x) => [x.chave, nivel])));
const PERFIS = [
  { id: "leitura", label: "Só leitura total", desc: "Vê todas as abas, não altera nada", mapa: () => Object.fromEntries(TODAS_CHAVES.map((c) => [c, "ver"])) },
  { id: "producao", label: "Produção", desc: "Edita produção, insumos e baixa; vê produtos", mapa: () => ({ ...de(["producao", "insumos", "baixa"], "editar"), ...de(["produtos", "dashboard"], "ver") }) },
  { id: "vendas", label: "Vendas", desc: "Edita vendas; vê produtos e dashboard", mapa: () => ({ ...de(["vendas"], "editar"), ...de(["produtos", "dashboard"], "ver") }) },
  { id: "financeiro", label: "Financeiro", desc: "Edita financeiro; vê contabilidade, fiscal e dashboard", mapa: () => ({ ...de(["financeiro"], "editar"), ...de(["contabilidade", "fiscal", "dashboard"], "ver") }) },
  { id: "contador", label: "Contador", desc: "Edita contabilidade e fiscal; vê financeiro", mapa: () => ({ ...de(["contabilidade", "fiscal"], "editar"), ...de(["financeiro"], "ver") }) },
];

const iniciais = (nome) => nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");
const primeiroNome = (nome) => (nome || "").split(/\s+/)[0] || "";
const dataBR = (iso) => (iso ? new Date(iso).toLocaleDateString("pt-BR") : "");

/** { chave: nivel } a partir do que a API devolve (permissoes = vê, edicao = edita). */
function mapaDe(u) {
  const m = {};
  for (const c of TODAS_CHAVES) m[c] = u?.edicao?.includes(c) ? "editar" : u?.permissoes?.includes(c) ? "ver" : "nenhum";
  return m;
}
const completo = (parcial) => Object.fromEntries(TODAS_CHAVES.map((c) => [c, parcial[c] || "nenhum"]));
const paraApi = (m) => ({ permissoes: TODAS_CHAVES.filter((c) => m[c] !== "nenhum"), edicao: TODAS_CHAVES.filter((c) => m[c] === "editar") });
const contar = (m) => TODAS_CHAVES.reduce((t, c) => ({ ...t, [m[c]]: t[m[c]] + 1 }), { nenhum: 0, ver: 0, editar: 0 });
const ABA = Object.fromEntries(AREAS.flatMap((a) => a.abas.map((x) => [x.chave, { ...x, area: a }])));
const gradiente = (nome) => {
  const h = [...(nome || "")].reduce((s, ch) => (s * 31 + ch.charCodeAt(0)) % 360, 7);
  return `linear-gradient(135deg, hsl(${h} 62% 52%), hsl(${(h + 40) % 360} 70% 42%))`;
};

// ---------- peças pequenas ----------

function Avatar({ u, tamanho = "h-10 w-10 text-sm" }) {
  return (
    <span className={`relative grid place-items-center shrink-0 rounded-full font-bold text-white ${tamanho}`}
      style={{ background: u.papel === "admin" ? "linear-gradient(135deg,#1F2840,#121826)" : gradiente(u.nome) }}>
      {iniciais(u.nome)}
      {u.papel === "admin" && (
        <span className="absolute -bottom-0.5 -right-0.5 grid place-items-center h-4 w-4 rounded-full bg-argila-400 ring-2 ring-white">
          <ShieldCheck className="h-2.5 w-2.5" />
        </span>
      )}
    </span>
  );
}

/** "Digital" do acesso: um quadradinho por aba, agrupados por área. */
function Digital({ mapa, admin, grande = false }) {
  const q = grande ? "h-3 w-3 rounded-[3px]" : "h-2 w-2 rounded-[2px]";
  let i = 0;
  return (
    <div className={`flex flex-wrap items-center ${grande ? "gap-x-2 gap-y-1.5" : "gap-x-1.5 gap-y-1"}`} aria-hidden>
      {AREAS.map((a) => (
        <span key={a.id} className="flex gap-[2px]">
          {a.abas.map((x) => {
            const idx = i++;
            return (
              <span key={x.chave} className={`${q} transition-colors duration-500 ${admin ? "bg-argila-400" : N[mapa[x.chave]].quadro}`}
                style={{ transitionDelay: `${idx * 12}ms` }} />
            );
          })}
        </span>
      ))}
    </div>
  );
}

/** Número que conta até o valor novo. */
function Contador({ valor }) {
  const [v, setV] = useState(valor);
  const atual = useRef(valor);
  useEffect(() => {
    const ini = atual.current, t0 = performance.now();
    if (ini === valor) return;
    let raf;
    const passo = (t) => {
      const p = Math.min(1, (t - t0) / 350);
      const n = Math.round(ini + (valor - ini) * (1 - Math.pow(1 - p, 3)));
      atual.current = n;
      setV(n);
      if (p < 1) raf = requestAnimationFrame(passo);
    };
    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  }, [valor]);
  return <span className="tnum">{v}</span>;
}

/** Seletor do pincel: Não vê / Ver / Editar, com a pílula deslizando. */
function Pincel({ valor, onChange }) {
  const i = NIVEIS.indexOf(valor);
  return (
    <div role="radiogroup" aria-label="Nível do pincel" className="relative grid grid-cols-3 rounded-xl bg-neutro-100 p-1 w-full sm:w-[300px]" data-testid="pincel">
      <span className={`absolute top-1 bottom-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-lg transition-all duration-300 ${FUNDO_PINCEL[valor]}`}
        style={{ transform: `translateX(${i * 100}%)`, transitionTimingFunction: "cubic-bezier(.3,1.4,.5,1)" }} />
      {NIVEIS.map((n) => {
        const Ic = N[n].icon;
        const ativo = n === valor;
        return (
          <button key={n} type="button" role="radio" aria-checked={ativo} onClick={() => onChange(n)} data-testid={`pincel-${n}`}
            className={`relative z-10 flex items-center justify-center gap-1.5 h-9 rounded-lg text-sm font-semibold transition-colors duration-300 ${ativo ? N[n].pincel : "text-neutro-500 hover:text-neutro-800"}`}>
            <Ic className="h-4 w-4" />{N[n].label}
          </button>
        );
      })}
    </div>
  );
}

/** Anel com a parte vista (azul) e a editável (verde) da área. */
function Anel({ ver, editar, total }) {
  const C = 2 * Math.PI * 15;
  const parte = (n) => `${(n / total) * C} ${C}`;
  return (
    <svg viewBox="0 0 36 36" className="h-9 w-9 -rotate-90 shrink-0" aria-hidden>
      <circle cx="18" cy="18" r="15" fill="none" strokeWidth="4" className="stroke-neutro-100" />
      <circle cx="18" cy="18" r="15" fill="none" strokeWidth="4" strokeLinecap="round" className="stroke-brand-500 transition-[stroke-dasharray] duration-500"
        strokeDasharray={ver + editar ? parte(ver + editar) : `0 ${C}`} />
      <circle cx="18" cy="18" r="15" fill="none" strokeWidth="4" strokeLinecap="round" className="stroke-green-500 transition-[stroke-dasharray] duration-500"
        strokeDasharray={editar ? parte(editar) : `0 ${C}`} />
    </svg>
  );
}

// ---------- mapa de acesso ----------

function Ficha({ aba, nivel, mudou, atraso, onPintar }) {
  const Ic = N[nivel].icon;
  return (
    <button type="button" data-chave={aba.chave} data-testid={`ficha-${aba.chave}`} data-nivel={nivel}
      onPointerDown={(e) => { if (e.button === 0) { e.preventDefault(); onPintar(aba.chave, true); } }}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPintar(aba.chave, true, true); } }}
      title={`${aba.label}: ${N[nivel].label}`}
      className={`group relative flex items-center gap-2.5 w-full rounded-lg border px-2.5 py-2 text-left text-sm select-none touch-none
        transition-[background-color,border-color,color,transform] duration-300 active:scale-[.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${N[nivel].ficha}`}
      style={{ transitionDelay: `${atraso}ms` }}>
      <span key={nivel} className={`grid place-items-center h-6 w-6 shrink-0 rounded-md animate-in zoom-in-50 spin-in-12 duration-300 ${N[nivel].icone}`}>
        <Ic className="h-3.5 w-3.5" />
      </span>
      <span className={`flex-1 leading-tight ${nivel === "nenhum" ? "" : "font-medium"}`}>{aba.label}</span>
      {mudou && (
        <span className="relative flex h-2 w-2" title="Alterado, ainda não salvo">
          <span className="absolute inline-flex h-full w-full rounded-full bg-argila-400 opacity-75 motion-safe:animate-ping" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-argila-500" />
        </span>
      )}
    </button>
  );
}

function CartaoArea({ area, mapa, salvo, pincel, onPintar, onPintarArea, ordem, cascata }) {
  const Ic = ICONES[area.id] || Boxes;
  const niveis = area.abas.map((x) => mapa[x.chave]);
  const ver = niveis.filter((n) => n === "ver").length, editar = niveis.filter((n) => n === "editar").length;
  const total = area.abas.length;
  const tudoNoPincel = niveis.every((n) => n === pincel);
  const resumo = editar === total ? "edita tudo" : ver + editar === 0 ? "não vê" : ver === total ? "só vê" : `${ver + editar} de ${total} · edita ${editar}`;
  return (
    <section className="rounded-2xl border bg-card p-3 animate-in fade-in slide-in-from-bottom-3 fill-mode-both duration-500"
      style={{ animationDelay: `${ordem * 45}ms` }} data-testid={`area-${area.id}`}>
      <button type="button" onClick={() => onPintarArea(area, tudoNoPincel ? "nenhum" : pincel)} data-testid={`area-pintar-${area.id}`}
        className="group flex w-full items-center gap-3 rounded-xl p-1 text-left hover:bg-neutro-50 transition-colors"
        title={tudoNoPincel ? "Tirar o acesso à área inteira" : `Pintar a área inteira com "${N[pincel].label}"`}>
        <span className="relative grid place-items-center">
          <Anel ver={ver} editar={editar} total={total} />
          <Ic className="absolute h-4 w-4 text-neutro-600" />
        </span>
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-bold leading-tight text-neutro-900">{area.label}</span>
          <span className="block text-xs text-neutro-500">{resumo}</span>
        </span>
        <Paintbrush className="h-4 w-4 text-neutro-300 opacity-0 group-hover:opacity-100 transition-opacity" />
      </button>
      <div className="mt-2 grid gap-1.5">
        {area.abas.map((x, i) => (
          <Ficha key={x.chave} aba={x} nivel={mapa[x.chave]} mudou={mapa[x.chave] !== salvo[x.chave]}
            atraso={cascata ? (ordem * 3 + i) * 18 : 0} onPintar={onPintar} />
        ))}
      </div>
    </section>
  );
}

/** O menu lateral como a pessoa vai ver, atualizando enquanto o administrador pinta. */
function PreviaMenu({ nome, mapa, admin }) {
  return (
    <div className="rounded-2xl bg-lateral p-3 text-white shadow-xl shadow-lateral/20" data-testid="previa-menu">
      <div className="flex items-center gap-2 px-1 pb-2 mb-2 border-b border-lateral-borda">
        <Eye className="h-3.5 w-3.5 text-lateral-texto" />
        <span className="text-[11px] font-semibold uppercase tracking-wider text-lateral-texto">Menu de {primeiroNome(nome) || "..."}</span>
      </div>
      <ul>
        {AREAS.map((a) => {
          const niveis = a.abas.map((x) => (admin ? "editar" : mapa[x.chave]));
          const vistas = niveis.filter((n) => n !== "nenhum").length;
          const edita = niveis.filter((n) => n === "editar").length;
          const Ic = ICONES[a.id] || Boxes;
          const selo = !vistas ? null : edita === vistas ? { t: "edita", c: "bg-green-500/15 text-green-300" } : edita ? { t: `edita ${edita}/${vistas}`, c: "bg-green-500/15 text-green-300" } : { t: "só vê", c: "bg-brand-400/15 text-brand-200" };
          return (
            <li key={a.id} className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${vistas ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
              <div className="overflow-hidden">
                <div className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13px] text-white/90">
                  <Ic className="h-4 w-4 text-lateral-texto" />
                  <span className="flex-1 truncate">{a.label}</span>
                  {selo && <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${selo.c}`}>{selo.t}</span>}
                </div>
              </div>
            </li>
          );
        })}
        <li className={`grid transition-[grid-template-rows,opacity] duration-300 ${admin ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
          <div className="overflow-hidden">
            <div className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13px] text-white/90">
              <Users className="h-4 w-4 text-lateral-texto" /><span className="flex-1">Usuários</span>
            </div>
          </div>
        </li>
      </ul>
      {!admin && TODAS_CHAVES.every((c) => mapa[c] === "nenhum") && (
        <p className="px-2 py-3 text-xs text-lateral-texto">Menu vazio: a pessoa entra mas não vê nenhuma área.</p>
      )}
    </div>
  );
}

// ---------- diálogos ----------

function DadosDialog({ aberto, usuario, usuarios, onFechar, onSalvo }) {
  const api = useApi();
  const novo = !usuario?.id;
  const [f, setF] = useState({ nome: "", email: "", senha: "", base: "nenhum" });
  const [verSenha, setVerSenha] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [chave, setChave] = useState(null);
  const k = aberto ? usuario?.id || "novo" : null;
  if (k !== chave) {
    setChave(k);
    setF({ nome: usuario?.nome || "", email: usuario?.email || "", senha: "", base: "nenhum" });
    setVerSenha(false);
  }
  const set = (c) => (e) => setF((x) => ({ ...x, [c]: e.target.value }));
  const modelos = (usuarios || []).filter((u) => u.papel !== "admin");

  const salvar = async (e) => {
    e.preventDefault();
    setSalvando(true);
    try {
      let r;
      if (novo) {
        const base = f.base === "nenhum" ? {} : f.base.startsWith("perfil:") ? PERFIS.find((p) => p.id === f.base.slice(7)).mapa() : mapaDe(modelos.find((u) => u.id === f.base));
        r = await api("post", "/usuarios", { nome: f.nome, email: f.email, senha: f.senha, papel: "usuario", ...paraApi(completo(base)) });
      } else {
        // só nome, e-mail e senha: o acesso continua como está gravado
        r = await api("put", `/usuarios/${usuario.id}`, { nome: f.nome, email: f.email, senha: f.senha, papel: usuario.papel, permissoes: usuario.permissoes || [], edicao: usuario.edicao || [] });
      }
      toast.success(novo ? "Usuário criado" : "Dados atualizados");
      onSalvo(r?.data?.id || r?.id || usuario?.id);
    } catch (err) { toast.error(errMsg(err)); }
    setSalvando(false);
  };

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && onFechar()}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={salvar}>
          <DialogHeader>
            <DialogTitle>{novo ? "Novo usuário" : "Dados de acesso"}</DialogTitle>
            <DialogDescription>{novo ? "A pessoa entra no sistema com este e-mail e senha." : "Deixe a senha em branco para manter a atual."}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="u-nome">Nome</Label>
              <Input id="u-nome" value={f.nome} onChange={set("nome")} autoComplete="off" data-testid="usuario-nome" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="u-email">E-mail</Label>
              <Input id="u-email" type="email" value={f.email} onChange={set("email")} autoComplete="off" data-testid="usuario-email" />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="u-senha">{novo ? "Senha" : "Nova senha"}</Label>
              <div className="relative">
                <Input id="u-senha" type={verSenha ? "text" : "password"} value={f.senha} onChange={set("senha")} autoComplete="new-password"
                  placeholder={novo ? "" : "Manter a senha atual"} className="pr-11" data-testid="usuario-senha" />
                <button type="button" onClick={() => setVerSenha((v) => !v)} aria-label={verSenha ? "Esconder senha" : "Mostrar senha"}
                  className="absolute right-1 top-1/2 -translate-y-1/2 grid place-items-center h-8 w-8 rounded-md text-neutro-500 hover:text-neutro-900 hover:bg-neutro-100">
                  {verSenha ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="text-xs text-neutro-500">Pelo menos 8 caracteres, com letras e números.</p>
            </div>
            {novo && (
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="u-base">Começar com o acesso de</Label>
                <select id="u-base" value={f.base} onChange={set("base")} data-testid="usuario-base"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <option value="nenhum">Ninguém (sem acesso, eu libero depois)</option>
                  <optgroup label="Perfis prontos">
                    {PERFIS.map((p) => <option key={p.id} value={`perfil:${p.id}`}>{p.label}: {p.desc}</option>)}
                  </optgroup>
                  {modelos.length > 0 && (
                    <optgroup label="Copiar de uma pessoa">
                      {modelos.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
                    </optgroup>
                  )}
                </select>
                <p className="text-xs text-neutro-500">Depois de criar, você ajusta aba por aba no mapa de acesso.</p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
            <Button type="submit" disabled={!f.nome.trim() || !f.email.trim() || (novo && !f.senha) || salvando} data-testid="usuario-salvar">
              {salvando ? "Salvando..." : novo ? "Criar usuário" : "Salvar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------- barra de alterações ----------

function BarraSalvar({ mudancas, mudouPapel, papel, salvando, tremer, onDesfazer, onSalvar }) {
  const n = mudancas.length + (mudouPapel ? 1 : 0);
  const visivel = n > 0;
  return (
    <div className={`fixed bottom-5 left-1/2 z-40 w-[min(640px,calc(100%-2rem))] -translate-x-1/2 transition-all duration-500
      ${visivel ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-[140%] opacity-0"}`} style={{ transitionTimingFunction: "cubic-bezier(.2,1.2,.4,1)" }} data-testid="barra-salvar">
      <div key={tremer} className={`flex items-center gap-3 rounded-2xl bg-lateral px-4 py-3 text-white shadow-2xl shadow-lateral/40 ring-1 ring-white/10 ${tremer ? "animate-tremer" : ""}`}>
        <span key={n} className="grid place-items-center h-8 min-w-8 px-2 rounded-full bg-argila-400 text-sm font-bold animate-in zoom-in-50 duration-300 tnum">{n}</span>
        <Popover>
          <PopoverTrigger asChild>
            <button type="button" className="flex-1 min-w-0 flex items-center gap-1.5 text-left text-sm hover:text-white text-white/85" data-testid="ver-alteracoes">
              <span className="truncate">{n === 1 ? "alteração não salva" : "alterações não salvas"}</span>
              <ChevronUp className="h-4 w-4 shrink-0 opacity-60" />
            </button>
          </PopoverTrigger>
          <PopoverContent side="top" align="start" className="w-[min(420px,calc(100vw-2rem))] p-0">
            <div className="px-4 py-3 border-b text-sm font-semibold">O que vai mudar</div>
            <ul className="max-h-72 overflow-y-auto py-1 text-sm">
              {mudouPapel && (
                <li className="flex items-center gap-2 px-4 py-1.5">
                  <ShieldCheck className="h-4 w-4 text-argila-500" />
                  <span className="flex-1">Administrador</span>
                  <span className={papel === "admin" ? "text-green-700 font-semibold" : "text-red-600 font-semibold"}>{papel === "admin" ? "passa a ser" : "deixa de ser"}</span>
                </li>
              )}
              {mudancas.map(({ chave, de: d, para }) => {
                const baixa = PESO[para] < PESO[d];
                return (
                  <li key={chave} className="flex items-center gap-2 px-4 py-1.5">
                    <span className="flex-1 min-w-0 truncate"><span className="text-neutro-500">{ABA[chave].area.label} ›</span> {ABA[chave].label}</span>
                    <span className="text-neutro-500 whitespace-nowrap">{N[d].label}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-neutro-400" />
                    <span className={`whitespace-nowrap font-semibold ${baixa ? "text-red-600" : "text-green-700"}`}>{N[para].label}</span>
                  </li>
                );
              })}
            </ul>
          </PopoverContent>
        </Popover>
        <Button type="button" variant="ghost" size="sm" onClick={onDesfazer} className="text-white/80 hover:text-white hover:bg-white/10" data-testid="desfazer">
          <Undo2 className="h-4 w-4" />Desfazer
        </Button>
        <Button type="button" size="sm" onClick={onSalvar} disabled={salvando} className="bg-white text-lateral hover:bg-white/90" data-testid="salvar-acesso">
          <Check className="h-4 w-4" />{salvando ? "Salvando..." : "Salvar"}
        </Button>
      </div>
    </div>
  );
}

// ---------- tela ----------

export default function Usuarios() {
  const api = useApi();
  const { usuario: eu } = useSessao();
  const { data: usuarios, error, reload } = useResource("/usuarios");
  const [selId, setSelId] = useState(null);
  const [mobileDetalhe, setMobileDetalhe] = useState(false);
  const [rascunho, setRascunho] = useState(null); // { id, papel, mapa }
  const [pincel, setPincel] = useState("editar");
  const [cascata, setCascata] = useState(0);
  const [tremer, setTremer] = useState(0);
  const [salvando, setSalvando] = useState(false);
  const [dados, setDados] = useState(null); // null | {} (novo) | usuario
  const [apagar, setApagar] = useState(null);
  const pintura = useRef(null); // { nivel } enquanto o botão está apertado

  const sel = usuarios?.find((u) => u.id === selId) || null;
  const salvo = useMemo(() => mapaDe(sel), [sel]);
  const mapa = rascunho?.id === selId ? rascunho.mapa : salvo;
  const papel = rascunho?.id === selId ? rascunho.papel : sel?.papel;
  const admin = papel === "admin";
  const mudancas = sel && !admin ? TODAS_CHAVES.filter((c) => mapa[c] !== salvo[c]).map((c) => ({ chave: c, de: salvo[c], para: mapa[c] })) : [];
  const mudouPapel = !!sel && papel !== sel.papel;
  const sujo = mudancas.length > 0 || mudouPapel;
  const souEu = sel?.id === eu?.id;

  // escolhe alguém ao abrir a tela
  useEffect(() => {
    if (usuarios?.length && !usuarios.some((u) => u.id === selId)) setSelId((usuarios.find((u) => u.papel !== "admin") || usuarios[0]).id);
  }, [usuarios, selId]);

  // lista de pessoas paginada; a pessoa escolhida fica sempre na página à vista (ao abrir a tela, ao criar ou apagar alguém)
  const pag = usePaginacao(usuarios, { chave: "usuarios.pessoas", padrao: 25 });
  const topoPessoas = useTopoAoPaginar(pag.pagina);
  const { setPagina, tamanho: porPagina } = pag;
  useEffect(() => {
    const i = (usuarios || []).findIndex((u) => u.id === selId);
    if (i >= 0) setPagina(Math.floor(i / porPagina) + 1);
  }, [selId, usuarios, porPagina, setPagina]);

  // avisa antes de fechar a aba com alterações pendentes
  useEffect(() => {
    if (!sujo) return;
    const f = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", f);
    return () => window.removeEventListener("beforeunload", f);
  }, [sujo]);

  const mexer = useCallback((fn, emCascata = false) => {
    if (!sel) return;
    setRascunho((r) => {
      const base = r?.id === sel.id ? r : { id: sel.id, papel: sel.papel, mapa: mapaDe(sel) };
      return { ...base, ...fn(base) };
    });
    if (emCascata) setCascata((c) => c + 1);
    else setCascata(0);
  }, [sel]);

  const pintar = useCallback((chave, inicio, teclado = false) => {
    if (!sel || admin) return;
    if (inicio) {
      // clicar numa aba que já está no nível do pincel tira o acesso (e arrastar a partir dela também)
      pintura.current = { nivel: mapa[chave] === pincel ? "nenhum" : pincel };
      if (teclado) {
        const nivel = pintura.current.nivel;
        pintura.current = null;
        return mexer((b) => ({ mapa: { ...b.mapa, [chave]: nivel } }));
      }
    }
    if (!pintura.current) return;
    const nivel = pintura.current.nivel;
    mexer((b) => (b.mapa[chave] === nivel ? {} : { mapa: { ...b.mapa, [chave]: nivel } }));
  }, [sel, admin, mapa, pincel, mexer]);

  // arrastar pintando (mouse e dedo): acha a ficha debaixo do ponteiro
  useEffect(() => {
    const mover = (e) => {
      if (!pintura.current) return;
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest?.("[data-chave]");
      if (el) pintar(el.getAttribute("data-chave"), false);
    };
    const soltar = () => { pintura.current = null; };
    window.addEventListener("pointermove", mover);
    window.addEventListener("pointerup", soltar);
    window.addEventListener("pointercancel", soltar);
    return () => { window.removeEventListener("pointermove", mover); window.removeEventListener("pointerup", soltar); window.removeEventListener("pointercancel", soltar); };
  }, [pintar]);

  const pintarArea = (area, nivel) => { if (!admin) mexer((b) => ({ mapa: { ...b.mapa, ...Object.fromEntries(area.abas.map((x) => [x.chave, nivel])) } }), true); };
  const aplicar = (novo) => mexer(() => ({ mapa: completo(novo) }), true);
  const desfazer = () => { setRascunho(null); setCascata((c) => c + 1); };

  const salvar = useCallback(async () => {
    if (!sel || !sujo) return;
    setSalvando(true);
    try {
      await api("put", `/usuarios/${sel.id}`, { nome: sel.nome, email: sel.email, senha: "", papel, ...(papel === "admin" ? { permissoes: [], edicao: [] } : paraApi(mapa)) });
      toast.success(`Acesso de ${primeiroNome(sel.nome)} salvo`);
      await reload();
      setRascunho(null);
    } catch (err) { toast.error(errMsg(err)); }
    setSalvando(false);
  }, [api, sel, sujo, papel, mapa, reload]);

  // Ctrl+S salva
  useEffect(() => {
    const f = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s" && sujo) { e.preventDefault(); salvar(); } };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [sujo, salvar]);

  const escolher = (id) => {
    if (id === selId) { setMobileDetalhe(true); return; }
    if (sujo) {
      setTremer((t) => t + 1);
      toast.warning("Salve ou desfaça as alterações antes de trocar de pessoa.");
      return;
    }
    setRascunho(null);
    setCascata(0);
    setSelId(id);
    setMobileDetalhe(true);
  };

  const confirmarApagar = async () => {
    try {
      await api("delete", `/usuarios/${apagar.id}`);
      toast.success("Usuário apagado");
      setRascunho(null);
      setSelId(null);
      reload();
    } catch (err) { toast.error(errMsg(err)); }
    setApagar(null);
  };

  if (eu && eu.papel !== "admin") {
    return <p className="text-sm text-neutro-500">Só administradores podem ver e alterar os usuários.</p>;
  }

  const qtd = contar(admin ? Object.fromEntries(TODAS_CHAVES.map((c) => [c, "editar"])) : mapa);
  const outros = (usuarios || []).filter((u) => u.id !== sel?.id && u.papel !== "admin");

  return (
    <div className="pb-24">
      {/* cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-[28px] leading-tight font-extrabold tracking-tight text-neutro-900" data-testid="page-title">Equipe e acessos</h1>
          <p className="text-sm text-neutro-500 mt-1">Escolha uma pessoa e pinte o que ela pode ver e editar.</p>
        </div>
        <Button onClick={() => setDados({})} data-testid="usuario-novo"><Plus className="h-4 w-4" />Novo usuário</Button>
      </div>

      {error && <p className="text-sm text-red-600">{errMsg(error)}</p>}
      {!usuarios && !error && <p className="text-sm text-neutro-500">Carregando...</p>}

      {usuarios && (
        <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)] items-start">
          {/* pessoas */}
          <aside className={`${mobileDetalhe ? "hidden lg:block" : ""} lg:sticky lg:top-6`}>
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-neutro-500">Pessoas · {usuarios.length}</span>
              <span className="flex items-center gap-2 text-[11px] text-neutro-500">
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-[2px] bg-brand-500" />vê</span>
                <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-[2px] bg-green-500" />edita</span>
              </span>
            </div>
            <ul ref={topoPessoas} className="space-y-2 scroll-mt-20">
              {pag.visiveis.map((u, i) => {
                const ativo = u.id === selId;
                const m = ativo ? mapa : mapaDe(u);
                const adm = ativo ? admin : u.papel === "admin";
                return (
                  <li key={u.id} className="animate-in fade-in slide-in-from-left-3 fill-mode-both duration-500" style={{ animationDelay: `${i * 50}ms` }}>
                    <button type="button" onClick={() => escolher(u.id)} data-testid={`usuario-${u.email}`}
                      className={`relative w-full overflow-hidden rounded-2xl border p-3 text-left transition-all duration-300
                        ${ativo ? "border-brand-300 bg-white shadow-lg shadow-brand-900/5 ring-1 ring-brand-200" : "bg-card hover:border-neutro-300 hover:-translate-y-0.5 hover:shadow-md"}`}>
                      <span className={`absolute left-0 top-3 bottom-3 w-1 rounded-r-full bg-brand-600 transition-transform duration-300 origin-center ${ativo ? "scale-y-100" : "scale-y-0"}`} />
                      <div className="flex items-center gap-3">
                        <Avatar u={{ ...u, papel: adm ? "admin" : "usuario" }} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-neutro-900 truncate">{u.nome}</span>
                            {u.id === eu?.id && <span className="text-[11px] text-neutro-500">(você)</span>}
                          </div>
                          <div className="text-xs text-neutro-500 truncate">{u.email}</div>
                        </div>
                        {ativo && sujo && <span className="h-2 w-2 rounded-full bg-argila-500 motion-safe:animate-pulse" title="Alterações não salvas" />}
                      </div>
                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <Digital mapa={m} admin={adm} />
                        {adm && <span className="text-[11px] font-semibold text-argila-700 whitespace-nowrap">Acesso total</span>}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
            {/* equipe pequena: o rodapé só aparece quando há mais pessoas que o menor tamanho de página */}
            {(pag.paginas > 1 || usuarios.length > 10) && <Paginacao pag={pag} rotulo="pessoas" testid="usuarios-paginacao" className="mt-3" />}
          </aside>

          {/* mapa de acesso */}
          {sel && (
            <div className={`${mobileDetalhe ? "" : "hidden lg:block"} min-w-0`}>
              <button type="button" onClick={() => setMobileDetalhe(false)} className="lg:hidden mb-3 flex items-center gap-1 text-sm font-medium text-brand-700">
                <ChevronLeft className="h-4 w-4" />Pessoas
              </button>

              <div key={sel.id} className="space-y-5">
                {/* quem é */}
                <div className="relative overflow-hidden rounded-3xl border bg-card p-5 animate-in fade-in zoom-in-95 duration-500">
                  <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full opacity-20 blur-3xl transition-[background] duration-700"
                    style={{ background: admin ? "#D67B4F" : gradiente(sel.nome) }} />
                  <div className="relative flex flex-wrap items-center gap-4">
                    <Avatar u={{ ...sel, papel }} tamanho="h-14 w-14 text-lg" />
                    <div className="min-w-0 flex-1">
                      <h2 className="text-xl font-extrabold tracking-tight text-neutro-900 truncate">{sel.nome}</h2>
                      <p className="text-sm text-neutro-500 truncate">{sel.email} · desde {dataBR(sel.criado_em)}</p>
                    </div>
                    <div className="flex w-full gap-1 sm:w-auto">
                      <Button variant="outline" size="sm" onClick={() => setDados(sel)} data-testid="editar-dados"><UserCog className="h-4 w-4" />Nome, e-mail e senha</Button>
                      <Button variant="ghost" size="icon" onClick={() => setApagar(sel)} disabled={souEu} aria-label={`Apagar ${sel.nome}`}
                        title={souEu ? "Você não pode apagar o seu próprio usuário" : "Apagar usuário"} className="text-neutro-500 hover:text-red-600"><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </div>

                  <div className="relative mt-5 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-center">
                    {/* barra com a proporção */}
                    <div>
                      <div className="flex h-2.5 overflow-hidden rounded-full bg-neutro-100">
                        <span className="bg-green-500 transition-[width] duration-500 ease-out" style={{ width: `${(qtd.editar / TODAS_CHAVES.length) * 100}%` }} />
                        <span className="bg-brand-500 transition-[width] duration-500 ease-out" style={{ width: `${(qtd.ver / TODAS_CHAVES.length) * 100}%` }} />
                      </div>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                        <span><b className="text-green-700"><Contador valor={qtd.editar} /></b> <span className="text-neutro-500">edita</span></span>
                        <span><b className="text-brand-700"><Contador valor={qtd.ver} /></b> <span className="text-neutro-500">só vê</span></span>
                        <span><b className="text-neutro-700"><Contador valor={qtd.nenhum} /></b> <span className="text-neutro-500">sem acesso</span></span>
                        <span className="text-neutro-400">de {TODAS_CHAVES.length} abas</span>
                      </div>
                    </div>
                    <label className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${admin ? "border-argila-200 bg-argila-50" : ""} ${souEu ? "opacity-70" : "cursor-pointer"}`}>
                      <Switch checked={admin} disabled={souEu} onCheckedChange={(v) => mexer(() => ({ papel: v ? "admin" : "usuario" }), true)} data-testid="usuario-admin" />
                      <span>
                        <span className="block text-sm font-semibold text-neutro-900">Administrador</span>
                        <span className="block text-[11px] text-neutro-500">{souEu ? "Você não pode tirar o seu" : "Tudo, e cria usuários"}</span>
                      </span>
                    </label>
                  </div>
                </div>

                {admin ? (
                  <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_260px] items-start">
                    <div className="rounded-3xl border border-argila-200 bg-gradient-to-br from-argila-50 to-white p-8 text-center animate-in fade-in zoom-in-95 duration-500">
                      <span className="mx-auto grid place-items-center h-14 w-14 rounded-2xl bg-argila-400 text-white shadow-lg shadow-argila-400/30 motion-safe:animate-in motion-safe:spin-in-12 duration-700">
                        <ShieldCheck className="h-7 w-7" />
                      </span>
                      <h3 className="mt-4 text-lg font-bold text-neutro-900">Acesso total</h3>
                      <p className="mt-1 text-sm text-neutro-600 max-w-sm mx-auto">Administrador vê e edita todas as abas e cria e altera usuários. Para escolher aba por aba, desligue “Administrador”.</p>
                    </div>
                    <PreviaMenu nome={sel.nome} mapa={mapa} admin />
                  </div>
                ) : (
                  <>
                    {/* ferramentas */}
                    <div className="flex flex-col gap-3 rounded-2xl border bg-card p-3 sm:flex-row sm:items-center animate-in fade-in slide-in-from-bottom-2 duration-500">
                      <Pincel valor={pincel} onChange={setPincel} />
                      <p className="flex-1 text-xs text-neutro-500 leading-snug">
                        Clique ou <b className="text-neutro-700">arraste</b> sobre as abas para pintar com o nível escolhido. Clicar no nome da área pinta a área inteira.
                      </p>
                      <div className="flex gap-1.5">
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button variant="outline" size="sm" data-testid="perfis"><Sparkles className="h-4 w-4" />Perfis</Button>
                          </PopoverTrigger>
                          <PopoverContent align="end" className="w-80 p-1.5">
                            {PERFIS.map((p) => (
                              <button key={p.id} type="button" onClick={() => aplicar(p.mapa())} data-testid={`perfil-${p.id}`}
                                className="w-full rounded-md px-3 py-2 text-left hover:bg-neutro-100">
                                <span className="block text-sm font-semibold">{p.label}</span>
                                <span className="block text-xs text-neutro-500">{p.desc}</span>
                              </button>
                            ))}
                            <div className="my-1 border-t" />
                            <button type="button" onClick={() => aplicar({})} className="w-full rounded-md px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50" data-testid="perfil-limpar">
                              Tirar todo o acesso
                            </button>
                          </PopoverContent>
                        </Popover>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button variant="outline" size="sm" disabled={!outros.length} data-testid="copiar-de"><Copy className="h-4 w-4" />Copiar de</Button>
                          </PopoverTrigger>
                          <PopoverContent align="end" className="w-72 p-1.5">
                            {outros.map((u) => (
                              <button key={u.id} type="button" onClick={() => aplicar(mapaDe(u))} className="flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left hover:bg-neutro-100">
                                <Avatar u={u} tamanho="h-7 w-7 text-[11px]" />
                                <span className="min-w-0 flex-1">
                                  <span className="block text-sm font-medium truncate">{u.nome}</span>
                                  <span className="mt-1 block"><Digital mapa={mapaDe(u)} /></span>
                                </span>
                              </button>
                            ))}
                          </PopoverContent>
                        </Popover>
                      </div>
                    </div>

                    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_260px] items-start">
                      <div className="grid gap-3 sm:grid-cols-2 min-[1800px]:grid-cols-3 items-start" data-testid="mapa-acesso">
                        {AREAS.map((a, i) => (
                          <CartaoArea key={a.id} area={a} mapa={mapa} salvo={salvo} pincel={pincel} ordem={i} cascata={cascata}
                            onPintar={pintar} onPintarArea={pintarArea} />
                        ))}
                      </div>
                      <div className="xl:sticky xl:top-6 space-y-3">
                        <PreviaMenu nome={sel.nome} mapa={mapa} admin={false} />
                        <div className="rounded-2xl border bg-card p-3">
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-neutro-500 mb-2">Digital do acesso</div>
                          <Digital mapa={mapa} grande />
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <BarraSalvar mudancas={mudancas} mudouPapel={mudouPapel} papel={papel} salvando={salvando} tremer={tremer} onDesfazer={desfazer} onSalvar={salvar} />

      <DadosDialog aberto={!!dados} usuario={dados} usuarios={usuarios} onFechar={() => setDados(null)}
        onSalvo={async (id) => { setDados(null); await reload(); if (id && !sujo) { setSelId(id); setRascunho(null); setMobileDetalhe(true); } }} />

      <AlertDialog open={!!apagar} onOpenChange={(v) => !v && setApagar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Apagar {apagar?.nome}?</AlertDialogTitle>
            <AlertDialogDescription>A pessoa perde o acesso ao sistema na hora. Os lançamentos que ela fez continuam.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmarApagar} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Apagar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
