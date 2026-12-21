"use client";
import { AbasArea } from "@/components/AbasArea";

export default function Producao({ children }) {
  return (
    <AbasArea area="producao" titulo="Produção"
      subtitulo="Vasos impressos prontos, por modelo e cor. Não mexe no estoque de insumos nem no CMV."
      testid={(a) => `prod-aba-${a.chave.split(".")[1]}`}>
      {children}
    </AbasArea>
  );
}
