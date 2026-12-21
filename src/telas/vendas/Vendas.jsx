"use client";
import { AbasArea } from "@/components/AbasArea";

export default function Vendas({ children }) {
  return (
    <AbasArea area="vendas" titulo="Receita de vendas"
      subtitulo="Notas fiscais de venda e de devolução emitidas pela Forma Home"
      testid={(a) => `vendas-aba-${a.chave.split(".")[1]}`}>
      {children}
    </AbasArea>
  );
}
