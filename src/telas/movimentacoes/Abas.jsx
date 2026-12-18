"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { useSessao } from "@/lib/sessao";
import { podeAbrir } from "@/lib/permissoes";

const ABAS = [["/movimentacoes", "Movimentações"], ["/movimentacoes/cmv", "CMV e custos"]];

export default function Abas({ children }) {
  const pathname = usePathname();
  const { usuario } = useSessao();
  return (
    <div>
      <PageHeader title="Estoque e CMV" subtitle="Entradas, baixas e ajustes de insumos e o custo das mercadorias vendidas" />
      <nav className="flex gap-1 border-b mb-6 overflow-x-auto overflow-y-hidden [scrollbar-width:thin]">
        {ABAS.filter(([href]) => podeAbrir(usuario, href)).map(([href, label]) => (
          <Link key={href} href={href} className={`px-3 xl:px-4 py-2 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
            pathname === href ? "border-brand-700 text-brand-800" : "border-transparent text-neutro-500 hover:text-neutro-800"}`}>{label}</Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
