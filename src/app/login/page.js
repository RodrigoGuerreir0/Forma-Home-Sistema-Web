"use client";
import dynamic from "next/dynamic";

const Tela = dynamic(() => import("@/telas/Login"), { ssr: false });

export default function Page() {
  return <Tela />;
}
