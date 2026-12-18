"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { useSessao } from "@/lib/sessao";
import { podeAbrir } from "@/lib/permissoes";

// Abas da área Fiscal. Para criar uma aba nova, adicione uma linha aqui.
const ABAS = [
  ["notas", "Notas recebidas", "notas"],
  ["importar-xml", "Importar XML", "importar-xml"],
  ["certificado", "Certificado digital", "certificado"],
];

export default function Fiscal({ children }) {
  const pathname = usePathname();
  const { usuario } = useSessao();
  return (
    <div>
      <PageHeader title="Fiscal" subtitle="Notas fiscais (NF-e e NFS-e) emitidas contra o seu CNPJ e entrada de insumos" />
      <nav className="flex gap-1 border-b mb-6 overflow-x-auto overflow-y-hidden [scrollbar-width:thin]">
        {ABAS.filter(([to]) => podeAbrir(usuario, `/fiscal/${to}`)).map(([to, label, id]) => {
          const href = `/fiscal/${to}`;
          const ativo = pathname === href;
          return (
            <Link key={id} href={href} data-testid={`fiscal-aba-${id}`}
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
