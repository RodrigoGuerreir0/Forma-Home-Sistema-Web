"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";

const ABAS = [
  ["painel", "Painel de vendas"],
  ["notas", "Notas fiscais"],
  ["importar", "Importar XML (UpSeller)"],
];

export default function Vendas({ children }) {
  const pathname = usePathname();
  return (
    <div>
      <PageHeader title="Receita de vendas" subtitle="Notas fiscais de venda e de devolução emitidas pela Forma Home" />
      <nav className="flex gap-1 border-b mb-6 overflow-x-auto overflow-y-hidden [scrollbar-width:thin]">
        {ABAS.map(([to, label]) => {
          const href = `/vendas/${to}`;
          const ativo = pathname === href;
          return (
            <Link key={to} href={href} data-testid={`vendas-aba-${to}`}
              className={`px-3 xl:px-4 py-2 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                ativo ? "border-emerald-700 text-emerald-800" : "border-transparent text-slate-500 hover:text-slate-800"}`}>
              {label}
            </Link>
          );
        })}
      </nav>
      {children}
    </div>
  );
}
