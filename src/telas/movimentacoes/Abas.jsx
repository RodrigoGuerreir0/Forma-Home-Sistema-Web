"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";

const ABAS = [["/movimentacoes", "Movimentações"], ["/movimentacoes/cmv", "CMV e custos"]];

export default function Abas({ children }) {
  const pathname = usePathname();
  return (
    <div>
      <PageHeader title="Estoque e CMV" subtitle="Entradas, baixas e ajustes de insumos e o custo das mercadorias vendidas" />
      <nav className="flex gap-1 border-b mb-6 overflow-x-auto overflow-y-hidden [scrollbar-width:thin]">
        {ABAS.map(([href, label]) => (
          <Link key={href} href={href} className={`px-3 xl:px-4 py-2 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
            pathname === href ? "border-emerald-700 text-emerald-800" : "border-transparent text-slate-500 hover:text-slate-800"}`}>{label}</Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
