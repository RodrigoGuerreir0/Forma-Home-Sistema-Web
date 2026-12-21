"use client";
import dynamic from "next/dynamic";
import { SkeletonLinhas } from "@/components/ui/skeleton";

const Tela = dynamic(() => import("@/telas/producao/Impressoras"), { ssr: false, loading: () => <SkeletonLinhas /> });

export default function Page() {
  return <Tela />;
}
