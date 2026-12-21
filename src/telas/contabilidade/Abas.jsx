"use client";
import { AbasArea } from "@/components/AbasArea";

export default function Abas({ children }) {
  return (
    <AbasArea area="contabilidade" titulo="Contabilidade"
      subtitulo="DRE e balancete gerenciais · Simples Nacional (Anexo II) · ITG 1000 e CPCs"
      testid={(a) => `cont-aba-${a.chave.split(".")[1]}`}>
      {children}
    </AbasArea>
  );
}
