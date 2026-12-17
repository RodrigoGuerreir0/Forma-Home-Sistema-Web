"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Boxes, Package, PackageMinus, History, Menu, Landmark, FileText, Printer, TrendingUp, BookOpenCheck } from "lucide-react";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import LogoFormaHome from "@/components/LogoFormaHome";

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

function NavItems({ onClick, compacto = false }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-1">
      {NAV.map(({ to, label, icon: Icon, id }) => {
        const ativo = to === "/" ? pathname === "/" : pathname === to || pathname.startsWith(`${to}/`);
        return (
          <Link
            key={to}
            href={to}
            onClick={onClick}
            title={label}
            data-testid={`nav-${id}`}
            className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${compacto ? "justify-center xl:justify-start" : ""} ${
              ativo ? "bg-emerald-50 text-emerald-800" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className={compacto ? "hidden xl:inline" : ""}>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

const Brand = ({ compacto = false }) => (
  <div className={`mb-6 flex items-center gap-2.5 ${compacto ? "justify-center xl:justify-start px-1 xl:px-3" : "px-3"}`}>
    <span title="Gestão Forma Home" className="shrink-0 text-slate-900"><LogoFormaHome className="h-10 w-10 xl:h-12 xl:w-12" /></span>
    <div className={`min-w-0 ${compacto ? "hidden xl:block" : ""}`}>
      <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-slate-500 leading-tight">Gestão</div>
      <div className="text-base font-semibold text-slate-900 leading-tight">Forma Home</div>
    </div>
  </div>
);

export default function Shell({ children }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen flex">
      <Toaster richColors position="top-right" />
      <aside className="hidden md:flex w-[68px] xl:w-60 shrink-0 flex-col border-r bg-white p-3 xl:p-4 sticky top-0 h-screen">
        <Brand compacto />
        <NavItems compacto />
        <div className="mt-auto px-3 pt-4 border-t text-xs text-slate-400 hidden xl:block">Sistema local · Forma Home</div>
      </aside>
      <div className="flex-1 min-w-0">
        <header className="md:hidden flex items-center justify-between border-b bg-white px-4 h-14">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" data-testid="menu-mobile"><Menu className="h-5 w-5" /></Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-64 p-4">
              <SheetTitle className="sr-only">Menu</SheetTitle>
              <Brand />
              <NavItems onClick={() => setOpen(false)} />
            </SheetContent>
          </Sheet>
          <span className="inline-flex items-center gap-2 font-semibold text-sm"><LogoFormaHome className="h-7 w-7" traco={1} />Gestão Forma Home</span>
          <span className="w-9" />
        </header>
        <main className="max-w-[1700px] mx-auto p-4 md:p-6 xl:p-8">{children}</main>
      </div>
    </div>
  );
}
