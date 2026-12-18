"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { useSessao } from "@/lib/sessao";
import { podeAbrir } from "@/lib/permissoes";

const ABAS = [
  ["dre", "DRE"],
  ["balancete", "Balancete"],
  ["conferencia", "Conferência"],
  ["imobilizado", "Imobilizado"],
  ["plano", "Plano de contas"],
  ["abertura", "Saldos de abertura"],
];

export default function Abas({ children }) {
  const pathname = usePathname();
  const { usuario } = useSessao();
  return (
    <div>
      <PageHeader title="Contabilidade" subtitle="DRE e balancete gerenciais · Simples Nacional (Anexo II) · ITG 1000 e CPCs" />
      <nav className="flex gap-1 border-b mb-6 overflow-x-auto overflow-y-hidden [scrollbar-width:thin]">
        {ABAS.filter(([to]) => podeAbrir(usuario, `/contabilidade/${to}`)).map(([to, label]) => {
          const href = `/contabilidade/${to}`;
          return (
            <Link key={to} href={href} className={`px-3 xl:px-4 py-2 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
              pathname === href ? "border-brand-700 text-brand-800" : "border-transparent text-neutro-500 hover:text-neutro-800"}`}>{label}</Link>
          );
        })}
      </nav>
      {children}
    </div>
  );
}
