"use client";
import dynamic from "next/dynamic";

const Tela = dynamic(() => import("@/telas/financeiro/contas/ContasPagar"), { ssr: false, loading: () => <p className="text-sm text-neutro-500">Carregando...</p> });

export default function Page() {
  return <Tela />;
}
