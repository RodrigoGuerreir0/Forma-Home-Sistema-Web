"use client";
import { AbasArea } from "@/components/AbasArea";

export default function Abas({ children }) {
  return (
    <AbasArea area="movimentacoes" titulo="Estoque e CMV"
      subtitulo="Entradas, baixas e ajustes de insumos e o custo das mercadorias vendidas"
      testid={(a) => `mov-aba-${a.chave.split(".")[1]}`}>
      {children}
    </AbasArea>
  );
}
