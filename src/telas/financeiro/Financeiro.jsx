"use client";
import { AbasArea } from "@/components/AbasArea";

export default function Financeiro({ children }) {
  return (
    <AbasArea area="financeiro" titulo="Financeiro"
      subtitulo="Extratos bancários, pagamentos e notas de compra"
      testid={(a) => `fin-aba-${a.chave.split(".")[1]}`}>
      {children}
    </AbasArea>
  );
}
