"use client";
import { createContext, useContext } from "react";

// A página aberta pode ser alterada pelo usuário logado? Quem dá o valor é o Portao (Shell.jsx),
// a partir do nível do usuário na aba ("ver" ou "editar"). Fora do Portao vale false: na dúvida, só leitura.
// A API barra de verdade; aqui é só para não mostrar botões que dariam erro.
export const EdicaoCtx = createContext(false);

/** true quando o usuário pode criar, alterar ou apagar nesta página. */
export const useEdicao = () => useContext(EdicaoCtx);

/** Mostra o conteúdo só para quem pode editar a página. */
export function SoEdicao({ children, senao = null }) {
  return useEdicao() ? children : senao;
}
