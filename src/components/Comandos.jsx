"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight, Clock, CornerDownLeft, Eye, Keyboard, Search, Zap } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useSessao } from "@/lib/sessao";
import { AREAS, abasVisiveis, podeEditar } from "@/lib/permissoes";

// Ações rápidas: atalhos para as telas de lançar/registrar (só aparecem para quem pode editar a aba).
const ACOES = [
  { rotulo: "Lançar produção", caminho: "/producao/lancar", termos: "imprimir vaso produzir" },
  { rotulo: "Registrar baixa de vasos", caminho: "/producao/baixa", termos: "saida vaso" },
  { rotulo: "Dar baixa em insumo", caminho: "/baixa", termos: "baixa manual perda uso" },
  { rotulo: "Importar extrato bancário", caminho: "/financeiro/importar", termos: "ofx csv banco" },
  { rotulo: "Classificar lançamentos", caminho: "/financeiro/lancamentos", termos: "categoria conciliar" },
  { rotulo: "Importar XML de compra", caminho: "/fiscal/importar-xml", termos: "nota entrada insumo" },
  { rotulo: "Importar vendas (UpSeller)", caminho: "/vendas/importar", termos: "xml venda" },
];

export const ATALHOS = [
  ["Ctrl K", "Abrir esta busca"],
  ["Ctrl B", "Recolher ou abrir o menu lateral"],
  ["g d", "Ir ao Dashboard"],
  ["g i", "Ir a Insumos"],
  ["g p", "Ir a Produtos"],
  ["g r", "Ir à Produção"],
  ["g v", "Ir a Vendas"],
  ["g f", "Ir ao Financeiro"],
  ["g c", "Ir à Contabilidade"],
  ["g x", "Ir ao Fiscal"],
  ["Alt 1…9", "Trocar de aba dentro da área"],
  ["?", "Mostrar os atalhos"],
];
const IR = { d: "dashboard", i: "insumos", p: "produtos", r: "producao", v: "vendas", f: "financeiro", c: "contabilidade", x: "fiscal", m: "movimentacoes", b: "baixa" };

const tira = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const RECENTES = "fh-recentes";

/** Pontuação simples: todas as palavras digitadas precisam aparecer; começo de palavra vale mais. */
function nota(texto, busca) {
  const t = tira(texto);
  let n = 0;
  for (const p of tira(busca).split(/\s+/).filter(Boolean)) {
    const i = t.indexOf(p);
    if (i < 0) return -1;
    n += i === 0 ? 3 : t[i - 1] === " " ? 2 : 1;
  }
  return n;
}

function digitando(e) {
  const el = e.target;
  return el?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el?.tagName);
}

/**
 * Paleta de comandos (Ctrl+K) e atalhos de teclado globais.
 * Lista só as abas que o usuário pode abrir; as ações de lançar só para quem pode editar.
 */
export function Comandos({ onAlternarMenu }) {
  const router = useRouter();
  const pathname = usePathname();
  const { usuario } = useSessao();
  const [aberto, setAberto] = useState(false);
  const [ajuda, setAjuda] = useState(false);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const lista = useRef(null);
  const [recentes, setRecentes] = useState([]);

  // guarda as últimas abas visitadas
  useEffect(() => {
    try {
      const r = JSON.parse(localStorage.getItem(RECENTES) || "[]").filter((c) => c !== pathname);
      const novo = [pathname, ...r].slice(0, 6);
      localStorage.setItem(RECENTES, JSON.stringify(novo));
      setRecentes(novo);
    } catch {}
  }, [pathname]);

  const abas = useMemo(() => {
    if (!usuario) return [];
    const r = AREAS.flatMap((a) => abasVisiveis(usuario, a.id).map((x) => ({
      tipo: "aba", rotulo: x.label, area: a.label, caminho: x.caminho, so: !podeEditar(usuario, x.caminho),
      texto: `${x.label} ${a.label}`,
    })));
    if (usuario.papel === "admin") r.push({ tipo: "aba", rotulo: "Usuários", area: "Administração", caminho: "/usuarios", texto: "usuarios equipe acessos permissoes" });
    return r;
  }, [usuario]);
  const acoes = useMemo(() => (usuario ? ACOES.filter((a) => podeEditar(usuario, a.caminho)).map((a) => ({ ...a, tipo: "acao", texto: `${a.rotulo} ${a.termos}` })) : []), [usuario]);

  const grupos = useMemo(() => {
    if (!q.trim()) {
      const rec = recentes.slice(1).map((c) => abas.find((a) => a.caminho === c)).filter(Boolean).slice(0, 4);
      return [["Recentes", rec], ["Ações rápidas", acoes.slice(0, 5)], ["Ir para", abas]].filter(([, l]) => l.length);
    }
    const ord = (l) => l.map((x) => [x, nota(x.texto, q)]).filter(([, n]) => n >= 0).sort((a, b) => b[1] - a[1]).map(([x]) => x);
    return [["Ir para", ord(abas)], ["Ações rápidas", ord(acoes)]].filter(([, l]) => l.length);
  }, [q, abas, acoes, recentes]);
  const plano = grupos.flatMap(([, l]) => l);

  useEffect(() => { setSel(0); }, [q, aberto]);
  useEffect(() => { lista.current?.querySelector(`[data-i="${sel}"]`)?.scrollIntoView({ block: "nearest" }); }, [sel]);

  // atalhos globais
  useEffect(() => {
    let g = 0;
    const tecla = (e) => {
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && k === "k") { e.preventDefault(); setAberto((v) => !v); return; }
      if ((e.ctrlKey || e.metaKey) && k === "b") { e.preventDefault(); onAlternarMenu?.(); return; }
      if (digitando(e) || e.ctrlKey || e.metaKey) return;
      if (e.altKey && /^[1-9]$/.test(e.key)) {
        const area = AREAS.find((a) => a.abas.some((x) => x.caminho === pathname));
        const destino = area && abasVisiveis(usuario, area.id)[Number(e.key) - 1];
        if (destino) { e.preventDefault(); router.push(destino.caminho); }
        return;
      }
      if (e.altKey) return;
      if (e.key === "?") { e.preventDefault(); setAjuda(true); return; }
      if (k === "g") { g = Date.now(); return; }
      if (g && Date.now() - g < 1200 && IR[k]) {
        g = 0;
        const destino = abasVisiveis(usuario, IR[k])[0];
        if (destino) router.push(destino.caminho);
      }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [router, pathname, usuario, onAlternarMenu]);

  const ir = (x) => { setAberto(false); setQ(""); if (x) router.push(x.caminho); };
  const teclaLista = (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(plano.length - 1, s + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); ir(plano[sel]); }
  };

  let i = -1;
  return (
    <>
      <Dialog open={aberto} onOpenChange={(v) => { setAberto(v); if (!v) setQ(""); }}>
        <DialogContent className="top-[12vh] translate-y-0 max-w-xl gap-0 overflow-hidden p-0 [&>button]:hidden" data-testid="comandos">
          <DialogTitle className="sr-only">Ir para</DialogTitle>
          <div className="flex items-center gap-3 border-b px-4">
            <Search className="h-4 w-4 shrink-0 text-neutro-400" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={teclaLista} data-testid="comandos-busca"
              placeholder="Buscar aba ou ação... (ex.: cartões, lançar)" aria-label="Buscar aba ou ação"
              className="h-14 flex-1 bg-transparent text-base outline-none placeholder:text-neutro-400" />
            <kbd className="rounded-md border bg-neutro-50 px-1.5 py-0.5 text-[11px] font-semibold text-neutro-500">Esc</kbd>
          </div>
          <div ref={lista} className="max-h-[min(60vh,440px)] overflow-y-auto p-2" role="listbox">
            {plano.length === 0 && <p className="px-3 py-8 text-center text-sm text-neutro-500">Nada encontrado para "{q}".</p>}
            {grupos.map(([nome, itens]) => (
              <div key={nome} className="mb-1">
                <div className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wider text-neutro-400">{nome}</div>
                {itens.map((x) => {
                  i++;
                  const me = i;
                  const Ic = nome === "Recentes" ? Clock : x.tipo === "acao" ? Zap : ArrowRight;
                  return (
                    <button key={`${nome}-${x.caminho}-${x.rotulo}`} type="button" role="option" aria-selected={sel === me} data-i={me}
                      onMouseMove={() => setSel(me)} onClick={() => ir(x)} data-testid={`cmd-${x.caminho}`}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors ${sel === me ? "bg-lateral text-white" : "text-neutro-700"}`}>
                      <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${sel === me ? "bg-white/10" : x.tipo === "acao" ? "bg-argila-50 text-argila-600" : "bg-neutro-100 text-neutro-500"}`}><Ic className="h-3.5 w-3.5" /></span>
                      <span className="min-w-0 flex-1 truncate font-semibold">{x.rotulo}</span>
                      {x.so && <Eye className={`h-3.5 w-3.5 ${sel === me ? "text-white/60" : "text-neutro-400"}`} aria-label="somente visualização" />}
                      {x.area && x.area !== x.rotulo && <span className={`text-xs ${sel === me ? "text-white/60" : "text-neutro-400"}`}>{x.area}</span>}
                      {sel === me && <CornerDownLeft className="h-3.5 w-3.5 text-white/60" />}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          <div className="flex items-center gap-4 border-t bg-neutro-50 px-4 py-2 text-[11px] text-neutro-500">
            <span><kbd className="font-semibold">↑↓</kbd> escolher</span><span><kbd className="font-semibold">Enter</kbd> abrir</span>
            <button type="button" className="ml-auto inline-flex items-center gap-1 hover:text-neutro-800" onClick={() => { setAberto(false); setAjuda(true); }}><Keyboard className="h-3.5 w-3.5" />Atalhos</button>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={ajuda} onOpenChange={setAjuda}>
        <DialogContent className="max-w-md" data-testid="atalhos">
          <DialogTitle>Atalhos de teclado</DialogTitle>
          <ul className="mt-2 divide-y text-sm">
            {ATALHOS.map(([k, d]) => (
              <li key={k} className="flex items-center justify-between py-2">
                <span className="text-neutro-600">{d}</span>
                <span className="flex gap-1">{k.split(" ").map((p) => <kbd key={p} className="min-w-6 rounded-md border bg-neutro-50 px-1.5 py-0.5 text-center text-xs font-semibold">{p}</kbd>)}</span>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Botão "Buscar... Ctrl K" para o menu lateral. */
export function BotaoComandos({ compacto = false, fino = false }) {
  const abrir = () => window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true }));
  // compacto: em tela média só o ícone; em tela grande também só o ícone quando o menu está recolhido (fino)
  const esconde = compacto ? (fino ? "hidden" : "hidden xl:inline") : "";
  const alinha = compacto ? (fino ? "justify-center px-0" : "justify-center px-0 xl:justify-start xl:px-3") : "px-3";
  return (
    <button type="button" onClick={abrir} data-testid="abrir-comandos" title="Buscar (Ctrl K)" aria-label="Buscar (Ctrl K)"
      className={`mb-4 flex h-10 w-full items-center gap-2 rounded-lg border border-white/10 bg-white/5 text-sm text-lateral-texto transition-colors hover:bg-white/10 hover:text-white ${alinha}`}>
      <Search className="h-4 w-4 shrink-0" />
      <span className={`flex-1 text-left ${esconde}`}>Buscar...</span>
      <kbd className={`rounded border border-white/15 px-1 text-[10px] font-semibold ${esconde}`}>Ctrl K</kbd>
    </button>
  );
}
