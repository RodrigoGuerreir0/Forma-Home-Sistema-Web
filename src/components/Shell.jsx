"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, Boxes, Package, PackageMinus, History, Menu, Landmark, FileText, Printer, TrendingUp, BookOpenCheck, Users, LogOut, Lock, Eye } from "lucide-react";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import LogoFormaHome from "@/components/LogoFormaHome";
import { SessaoProvider, useSessao } from "@/lib/sessao";
import { abasVisiveis, destinoPermitido, podeAbrir, podeEditar } from "@/lib/permissoes";
import { EdicaoCtx } from "@/lib/edicao";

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
  if (!usuario) return null;
  // só as áreas com pelo menos uma aba liberada; o link abre a primeira aba liberada da área
  const itens = NAV.map((n) => ({ ...n, href: abasVisiveis(usuario, n.id)[0]?.caminho })).filter((n) => n.href);
  if (usuario.papel === "admin") itens.push(...NAV_ADMIN.map((n) => ({ ...n, href: n.to })));
  return (
    <nav className="flex flex-col gap-0.5">
      {itens.map(({ to, href, label, icon: Icon, id }) => {
        const ativo = to === "/" ? pathname === "/" : pathname === to || pathname.startsWith(`${to}/`);
        return (
          <Link
            key={to}
            href={href}
            onClick={onClick}
            title={label}
            data-testid={`nav-${id}`}
            className={`relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${compacto ? "justify-center xl:justify-start" : ""} ${
              ativo
                ? "bg-lateral-ativo text-white before:absolute before:left-0 before:top-2 before:bottom-2 before:w-[3px] before:rounded-full before:bg-argila-500"
                : "text-lateral-texto hover:bg-white/5 hover:text-white"
            }`}
          >
            <Icon className={`h-4 w-4 shrink-0 ${ativo ? "text-argila-300" : ""}`} />
            <span className={compacto ? "hidden xl:inline" : ""}>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

const Brand = ({ compacto = false }) => (
  <div className={`mb-6 flex items-center gap-2.5 ${compacto ? "justify-center xl:justify-start px-1 xl:px-3" : "px-3"}`}>
    <span title="Gestão Forma Home" className="shrink-0 text-white"><LogoFormaHome className="h-10 w-10 xl:h-11 xl:w-11" traco={1.4} /></span>
    <div className={`min-w-0 ${compacto ? "hidden xl:block" : ""}`}>
      <div className="text-xs font-medium text-lateral-texto leading-tight">Gestão</div>
      <div className="text-base font-bold text-white leading-tight">Forma Home</div>
    </div>
  </div>
);

/** Usuário logado e botão de sair, no pé do menu. */
function Conta({ compacto = false }) {
  const { usuario, sair } = useSessao();
  if (!usuario) return null;
  const ini = usuario.nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");
  return (
    <div className={`flex items-center gap-2.5 ${compacto ? "justify-center xl:justify-start" : ""}`}>
      <span className="grid place-items-center h-9 w-9 shrink-0 rounded-full bg-lateral-ativo text-xs font-bold text-white" title={usuario.nome}>{ini}</span>
      <div className={`min-w-0 flex-1 ${compacto ? "hidden xl:block" : ""}`}>
        <div className="text-sm font-semibold text-white truncate">{usuario.nome}</div>
        <div className="text-xs text-lateral-texto truncate">{usuario.papel === "admin" ? "Administrador" : usuario.email}</div>
      </div>
      <button type="button" onClick={sair} title="Sair" aria-label="Sair do sistema" data-testid="sair"
        className={`grid place-items-center h-9 w-9 shrink-0 rounded-lg text-lateral-texto hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${compacto ? "hidden xl:grid" : ""}`}>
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
  const pode = !!usuario && podeAbrir(usuario, pathname);
  const destino = usuario && !pode ? destinoPermitido(usuario, pathname) : null;
  useEffect(() => {
    if (destino && destino !== pathname) router.replace(destino);
  }, [destino, pathname, router]);
  if (carregando || !usuario) return <p className="text-sm text-neutro-500">Carregando...</p>;
  if (pode) {
    const edita = podeEditar(usuario, pathname);
    return (
      <EdicaoCtx.Provider value={edita}>
        {!edita && (
          <div className="mb-4 flex items-center gap-2 rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-sm text-brand-800" data-testid="so-visualizar">
            <Eye className="h-4 w-4 shrink-0" />
            <span><strong className="font-semibold">Somente visualização.</strong> Você pode consultar esta aba, mas não criar, alterar nem apagar.</span>
          </div>
        )}
        {children}
      </EdicaoCtx.Provider>
    );
  }
  if (destino) return <p className="text-sm text-neutro-500">Carregando...</p>;
  return (
    <div className="max-w-md mx-auto mt-16 text-center" data-testid="sem-acesso">
      <span className="mx-auto grid place-items-center h-12 w-12 rounded-full bg-neutro-100 text-neutro-500"><Lock className="h-5 w-5" /></span>
      <h1 className="mt-4 text-xl font-bold text-neutro-900">Sem acesso liberado</h1>
      <p className="mt-2 text-sm text-neutro-500">Seu usuário ainda não tem nenhuma área liberada. Peça para um administrador liberar na tela de Usuários.</p>
    </div>
  );
}

function Moldura({ children }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen flex">
      <Toaster richColors position="top-right" />
      <aside className="hidden md:flex w-[68px] xl:w-60 shrink-0 flex-col border-r border-lateral-borda bg-lateral p-3 xl:p-4 sticky top-0 h-screen">
        <Brand compacto />
        <NavItems compacto />
        <div className="mt-auto pt-4 border-t border-lateral-borda xl:px-1"><Conta compacto /></div>
      </aside>
      <div className="flex-1 min-w-0">
        <header className="md:hidden flex items-center justify-between bg-lateral text-white px-4 h-14 sticky top-0 z-30">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="text-white hover:bg-white/10 hover:text-white" aria-label="Abrir menu" data-testid="menu-mobile"><Menu className="h-5 w-5" /></Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-64 p-4 bg-lateral border-lateral-borda text-white [&>button]:text-white">
              <SheetTitle className="sr-only">Menu</SheetTitle>
              <Brand />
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
  );
}
