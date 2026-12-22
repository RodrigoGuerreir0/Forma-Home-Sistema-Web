"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, Boxes, Package, PackageMinus, History, Menu, Landmark, FileText, Printer, TrendingUp, BookOpenCheck, Users, LogOut, Lock, Eye, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import LogoFormaHome from "@/components/LogoFormaHome";
import { SessaoProvider, useSessao } from "@/lib/sessao";
import { abasVisiveis, destinoPermitido, podeAbrir, podeEditar, rotaConhecida } from "@/lib/permissoes";
import { EdicaoCtx } from "@/lib/edicao";
import { BotaoComandos, Comandos } from "@/components/Comandos";

// menu lateral fino (só ícones) também em tela grande, escolhido pela pessoa (Ctrl+B)
const FinoCtx = createContext(false);
/** classes que escondem o texto quando o menu está compacto: em tela média sempre; em tela grande só se recolhido */
function useEsconde(compacto) {
  const fino = useContext(FinoCtx);
  return compacto ? (fino ? "hidden" : "hidden lg:inline") : "";
}

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, id: "dashboard" },
  { to: "/insumos", label: "Insumos", icon: Boxes, id: "insumos" },
  { to: "/produtos", label: "Produtos", icon: Package, id: "produtos" },
  { to: "/baixa", label: "Baixa manual", icon: PackageMinus, id: "baixa" },
  { to: "/movimentacoes", label: "Movimentações e CMV", icon: History, id: "movimentacoes" },
  { to: "/producao", label: "Produção", icon: Printer, id: "producao" },
  { to: "/vendas", label: "Receita de vendas", icon: TrendingUp, id: "vendas" },
  { to: "/financeiro", label: "Financeiro", icon: Landmark, id: "financeiro" },
  { to: "/contabilidade", label: "Contabilidade", icon: BookOpenCheck, id: "contabilidade" },
  { to: "/fiscal", label: "Fiscal", icon: FileText, id: "fiscal" },
];
const NAV_ADMIN = [{ to: "/usuarios", label: "Usuários", icon: Users, id: "usuarios" }];

function NavItems({ onClick, compacto = false }) {
  const pathname = usePathname();
  const { usuario } = useSessao();
  const esconde = useEsconde(compacto);
  const fino = useContext(FinoCtx);
  const comSub = !compacto || !fino; // sub-abas só com o menu largo
  if (!usuario) return null;
  // só as áreas com pelo menos uma aba liberada; o link abre a primeira aba liberada da área
  const itens = NAV.map((n) => ({ ...n, href: abasVisiveis(usuario, n.id)[0]?.caminho })).filter((n) => n.href);
  if (usuario.papel === "admin") itens.push(...NAV_ADMIN.map((n) => ({ ...n, href: n.to })));
  return (
    <nav className="flex flex-col gap-0.5">
      {itens.map(({ to, href, label, icon: Icon, id }) => {
        const ativo = to === "/" ? pathname === "/" : pathname === to || pathname.startsWith(`${to}/`);
        const subs = ativo && comSub && id !== "usuarios" ? abasVisiveis(usuario, id) : [];
        return (
          <div key={to}>
          <Link
            href={href}
            onClick={onClick}
            title={label}
            data-testid={`nav-${id}`}
            className={`relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${compacto ? (fino ? "justify-center" : "justify-center lg:justify-start") : ""} ${
              ativo
                ? "bg-lateral-ativo text-white before:absolute before:left-0 before:top-2 before:bottom-2 before:w-[3px] before:rounded-full before:bg-argila-500"
                : "text-lateral-texto hover:bg-white/5 hover:text-white"
            }`}
          >
            <Icon className={`h-4 w-4 shrink-0 ${ativo ? "text-argila-300" : ""}`} />
            <span className={esconde}>{label}</span>
          </Link>
          {subs.length > 1 && (
            <div className={`grid-rows-[1fr] ${compacto ? "hidden lg:grid" : "grid"} animate-in fade-in slide-in-from-top-1 duration-300`}>
              <div className="ml-[22px] mt-0.5 mb-1 flex flex-col gap-px border-l border-lateral-borda pl-2">
                {subs.map((x) => {
                  const aqui = pathname === x.caminho;
                  const edita = podeEditar(usuario, x.caminho);
                  return (
                    <Link key={x.chave} href={x.caminho} onClick={onClick} data-testid={`nav-sub-${x.chave}`}
                      className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-[13px] transition-colors ${aqui ? "bg-white/10 text-white font-semibold" : "text-lateral-texto hover:text-white"}`}>
                      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${edita ? "bg-green-400" : "bg-brand-400"}`} title={edita ? "ver e editar" : "somente ver"} />
                      <span className="truncate">{x.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
          </div>
        );
      })}
    </nav>
  );
}

/**
 * Logo no topo do menu. Em tela grande, o botão de recolher fica ao lado da logo; com o menu recolhido,
 * passar o mouse na logo transforma ela no botão de abrir (como no ChatGPT).
 */
function Brand({ compacto = false, onAlternar }) {
  const fino = useContext(FinoCtx);
  const esconde = useEsconde(compacto);
  const logo = <LogoFormaHome className="h-10 w-10 lg:h-11 lg:w-11" traco={1.4} />;
  if (compacto && fino) {
    // menu recolhido: a logo vira o botão de abrir ao passar o mouse, e logo embaixo fica um botão de abrir sempre visível
    return (
      <div className="mb-4 flex flex-col items-center gap-2 px-1">
        <span title="Gestão Forma Home" className="text-white lg:hidden">{logo}</span>
        <button type="button" onClick={onAlternar} title="Abrir o menu (Ctrl B)" aria-label="Abrir o menu" tabIndex={-1}
          className="group relative hidden lg:grid h-11 w-11 place-items-center rounded-xl text-white transition-colors hover:bg-white/10">
          <span className="transition-all duration-200 group-hover:scale-75 group-hover:opacity-0">{logo}</span>
          <PanelLeftOpen className="absolute h-5 w-5 scale-75 opacity-0 transition-all duration-200 group-hover:scale-100 group-hover:opacity-100" />
        </button>
        <button type="button" onClick={onAlternar} data-testid="recolher-menu" title="Abrir o menu (Ctrl B)" aria-label="Abrir o menu"
          className="hidden lg:grid h-9 w-9 place-items-center rounded-lg text-lateral-texto transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400">
          <PanelLeftOpen className="h-[18px] w-[18px]" />
        </button>
      </div>
    );
  }
  return (
  <div className={`mb-5 flex items-center gap-2.5 ${compacto ? "justify-center lg:justify-start px-1 lg:pl-3 lg:pr-0" : "px-3"}`}>
    <span title="Gestão Forma Home" className="shrink-0 text-white">{logo}</span>
    <div className={`min-w-0 flex-1 ${esconde.replace("lg:inline", "lg:block")}`}>
      <div className="text-xs font-medium text-lateral-texto leading-tight">Gestão</div>
      <div className="text-base font-bold text-white leading-tight">Forma Home</div>
    </div>
    {compacto && (
      <button type="button" onClick={onAlternar} data-testid="recolher-menu" title="Recolher o menu (Ctrl B)" aria-label="Recolher o menu"
        className="hidden lg:grid h-9 w-9 shrink-0 place-items-center rounded-lg text-lateral-texto transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400">
        <PanelLeftClose className="h-[18px] w-[18px]" />
      </button>
    )}
  </div>
  );
}

/** Usuário logado e botão de sair, no pé do menu. */
function Conta({ compacto = false }) {
  const { usuario, sair } = useSessao();
  const fino = useContext(FinoCtx);
  const esconde = useEsconde(compacto);
  if (!usuario) return null;
  const ini = usuario.nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");
  return (
    <div className={`flex items-center gap-2.5 ${compacto ? (fino ? "justify-center" : "justify-center lg:justify-start") : ""}`}>
      <span className="grid place-items-center h-9 w-9 shrink-0 rounded-full bg-lateral-ativo text-xs font-bold text-white" title={usuario.nome}>{ini}</span>
      <div className={`min-w-0 flex-1 ${esconde.replace("lg:inline", "lg:block")}`}>
        <div className="text-sm font-semibold text-white truncate">{usuario.nome}</div>
        <div className="text-xs text-lateral-texto truncate">{usuario.papel === "admin" ? "Administrador" : usuario.email}</div>
      </div>
      <button type="button" onClick={sair} title="Sair" aria-label="Sair do sistema" data-testid="sair"
        className={`grid place-items-center h-9 w-9 shrink-0 rounded-lg text-lateral-texto hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${compacto ? (fino ? "hidden" : "hidden lg:grid") : ""}`}>
        <LogOut className="h-4 w-4" />
      </button>
    </div>
  );
}

export default function Shell({ children }) {
  const pathname = usePathname();
  // a tela de login ocupa a página inteira, sem menu
  if (pathname === "/login") return <><Toaster richColors position="top-right" />{children}</>;
  return <SessaoProvider><Moldura>{children}</Moldura></SessaoProvider>;
}

/**
 * Só mostra a página se o usuário pode abri-la. Sem acesso, a tela nem carrega (não chama a API):
 * vai para a primeira aba liberada. A API barra de novo do lado dela.
 */
function Portao({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { usuario, carregando } = useSessao();
  const pode = !!usuario && (podeAbrir(usuario, pathname) || !rotaConhecida(pathname));
  const destino = usuario && !pode ? destinoPermitido(usuario, pathname) : null;
  useEffect(() => {
    if (destino && destino !== pathname) router.replace(destino);
  }, [destino, pathname, router]);
  if (carregando || !usuario) return <Abertura />;
  if (pode) {
    const edita = podeEditar(usuario, pathname);
    return (
      <EdicaoCtx.Provider value={edita}>
        {!edita && rotaConhecida(pathname) && (
          <div className="mb-4 inline-flex max-w-full items-center gap-2 rounded-full border border-brand-200 bg-brand-50 py-1 pl-1 pr-3 text-xs text-brand-800 animate-in fade-in slide-in-from-top-1 duration-300" data-testid="so-visualizar"
            title="Você pode consultar esta aba, mas não criar, alterar nem apagar. Peça a um administrador para liberar a edição.">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-100"><Eye className="h-3.5 w-3.5" /></span>
            <span className="truncate"><strong className="font-semibold">Somente visualização.</strong> Você consulta, mas não cria, altera nem apaga.</span>
          </div>
        )}
        {children}
      </EdicaoCtx.Provider>
    );
  }
  if (destino) return <Abertura />;
  return (
    <div className="max-w-md mx-auto mt-16 text-center" data-testid="sem-acesso">
      <span className="mx-auto grid place-items-center h-12 w-12 rounded-full bg-neutro-100 text-neutro-500"><Lock className="h-5 w-5" /></span>
      <h1 className="mt-4 text-xl font-bold text-neutro-900">Sem acesso liberado</h1>
      <p className="mt-2 text-sm text-neutro-500">Seu usuário ainda não tem nenhuma área liberada. Peça para um administrador liberar na tela de Usuários.</p>
    </div>
  );
}

/** Tela de abertura enquanto a sessão carrega: o logo "imprime" de baixo para cima. */
function Abertura() {
  return (
    <div className="grid min-h-[60vh] place-items-center" data-testid="abertura" aria-busy="true" aria-label="Carregando">
      <div className="flex flex-col items-center gap-3 animate-in fade-in duration-700">
        <span className="relative grid h-16 w-16 place-items-center overflow-hidden rounded-2xl bg-lateral text-white">
          <LogoFormaHome className="h-11 w-11" traco={1.3} />
          <span className="absolute inset-x-0 bottom-0 h-full origin-bottom bg-lateral/70 motion-safe:animate-[imprimir_1.6s_ease-in-out_infinite]" />
        </span>
        <span className="text-xs font-semibold uppercase tracking-[0.2em] text-neutro-400">Carregando</span>
      </div>
    </div>
  );
}

function Moldura({ children }) {
  const [open, setOpen] = useState(false);
  const [fino, setFino] = useState(false);
  useEffect(() => { try { setFino(localStorage.getItem("fh-menu-fino") === "1"); } catch {} }, []);
  const alternar = useCallback(() => setFino((v) => { try { localStorage.setItem("fh-menu-fino", v ? "0" : "1"); } catch {} return !v; }), []);
  return (
    <FinoCtx.Provider value={fino}>
    <div className="min-h-screen flex">
      <Toaster richColors position="top-right" />
      <Comandos onAlternarMenu={alternar} />
      <aside className={`hidden md:flex w-[68px] ${fino ? "" : "lg:w-60"} shrink-0 flex-col border-r border-lateral-borda bg-lateral p-3 ${fino ? "" : "lg:p-4"} sticky top-0 h-screen transition-[width] duration-300`} data-testid="menu-lateral" data-fino={fino ? "1" : "0"}>
        <Brand compacto onAlternar={alternar} />
        <BotaoComandos compacto fino={fino} />
        <div className="-mx-1 flex-1 overflow-y-auto px-1 [scrollbar-width:none]"><NavItems compacto /></div>
        <div className={`pt-3 border-t border-lateral-borda ${fino ? "" : "lg:px-1"}`}><Conta compacto /></div>
      </aside>
      <div className="flex-1 min-w-0">
        <header className="md:hidden flex items-center justify-between bg-lateral text-white px-4 h-14 sticky top-0 z-30">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="text-white hover:bg-white/10 hover:text-white" aria-label="Abrir menu" data-testid="menu-mobile"><Menu className="h-5 w-5" /></Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-64 overflow-y-auto p-4 bg-lateral border-lateral-borda text-white [&>button]:text-white">
              <SheetTitle className="sr-only">Menu</SheetTitle>
              <Brand />
              <BotaoComandos />
              <NavItems onClick={() => setOpen(false)} />
              <div className="mt-6 pt-4 border-t border-lateral-borda"><Conta /></div>
            </SheetContent>
          </Sheet>
          <span className="inline-flex items-center gap-2 font-semibold text-sm"><LogoFormaHome className="h-7 w-7" traco={1} />Gestão Forma Home</span>
          <span className="w-9" />
        </header>
        <main className="max-w-[1700px] mx-auto p-4 md:p-6 xl:p-8"><Portao>{children}</Portao></main>
      </div>
    </div>
    </FinoCtx.Provider>
  );
}
