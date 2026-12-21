"use client";
import { AbasArea } from "@/components/AbasArea";

export default function Fiscal({ children }) {
  return (
    <AbasArea area="fiscal" titulo="Fiscal"
      subtitulo="Notas fiscais (NF-e e NFS-e) emitidas contra o seu CNPJ e entrada de insumos"
      testid={(a) => `fiscal-aba-${a.chave.split(".")[1]}`}>
      {children}
    </AbasArea>
  );
}
