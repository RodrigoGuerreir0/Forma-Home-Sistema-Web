"use client";
import dynamic from "next/dynamic";

const Tela = dynamic(() => import("@/telas/contabilidade/Abertura"), { ssr: false, loading: () => <p className="text-sm text-neutro-500">Carregando...</p> });

export default function Page() {
  return <Tela />;
}
