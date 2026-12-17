"use client";
import dynamic from "next/dynamic";

const Tela = dynamic(() => import("@/telas/financeiro/ImportarExtrato"), { ssr: false, loading: () => <p className="text-sm text-neutro-500">Carregando...</p> });

export default function Page() {
  return <Tela />;
}
