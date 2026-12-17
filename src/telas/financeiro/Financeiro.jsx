"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";

const ABAS = [
  ["", "Visão geral", "visao-geral"],
  ["lancamentos", "Lançamentos", "lancamentos"],
  ["importar", "Importar extrato", "importar"],
  ["extratos-pdf", "Extratos em PDF", "extratos-pdf"],
  ["cartoes", "Cartões", "cartoes"],
  ["contas-pagar", "Contas a pagar", "contas-pagar"],
  ["boletos", "Boletos (DDA)", "boletos"],
  ["cadastros", "Contas e categorias", "cadastros"],
];

export default function Financeiro({ children }) {
  const pathname = usePathname();
  return (
    <div>
      <PageHeader title="Financeiro" subtitle="Extratos bancários, pagamentos e notas de compra" />
      <nav className="flex gap-1 border-b mb-6 overflow-x-auto overflow-y-hidden [scrollbar-width:thin]">
        {ABAS.map(([to, label, id]) => {
          const href = to ? `/financeiro/${to}` : "/financeiro";
          const ativo = pathname === href;
          return (
            <Link
              key={id}
              href={href}
              data-testid={`fin-aba-${id}`}
              className={`px-3 xl:px-4 py-2 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                ativo ? "border-emerald-700 text-emerald-800" : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {label}
            </Link>
          );
        })}
      </nav>
      {children}
    </div>
  );
}
