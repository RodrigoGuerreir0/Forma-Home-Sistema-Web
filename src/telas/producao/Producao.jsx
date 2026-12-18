"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { useSessao } from "@/lib/sessao";
import { podeAbrir } from "@/lib/permissoes";

// Abas da Produção (estoque de vasos impressos, separado do estoque de insumos)
const ABAS = [
  ["impressoras", "Impressoras"],
  ["estoque", "Estoque de vasos"],
  ["lancar", "Lançar produção"],
  ["baixa", "Baixa de vasos"],
  ["historico", "Histórico"],
  ["cadastros", "Modelos, cores e impressoras"],
];

export default function Producao({ children }) {
  const pathname = usePathname();
  const { usuario } = useSessao();
  return (
    <div>
      <PageHeader title="Produção" subtitle="Vasos impressos prontos, por modelo e cor. Não mexe no estoque de insumos nem no CMV." />
      <nav className="flex gap-1 border-b mb-6 overflow-x-auto overflow-y-hidden [scrollbar-width:thin]">
        {ABAS.filter(([to]) => podeAbrir(usuario, `/producao/${to}`)).map(([to, label]) => {
          const href = `/producao/${to}`;
          const ativo = pathname === href;
          return (
            <Link key={to} href={href} data-testid={`prod-aba-${to}`}
              className={`px-3 xl:px-4 py-2 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                ativo ? "border-brand-700 text-brand-800" : "border-transparent text-neutro-500 hover:text-neutro-800"}`}>
              {label}
            </Link>
          );
        })}
      </nav>
      {children}
    </div>
  );
}
