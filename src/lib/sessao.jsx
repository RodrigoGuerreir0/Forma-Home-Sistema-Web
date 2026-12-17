"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import axios from "axios";
import "@/lib/api"; // instala o redirecionamento para o login quando a sessão vence

const Ctx = createContext({ usuario: null, carregando: true, sair: async () => {}, recarregar: async () => {} });

/** Usuário logado (nome, e-mail, papel) para o menu e para esconder o que é só de administrador. */
export function SessaoProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const recarregar = useCallback(async () => {
    try {
      const r = await axios.get("/api/auth/eu");
      setUsuario(r.data);
    } catch {
      setUsuario(null); // 401: o interceptor de api.js já manda para o login
    }
    setCarregando(false);
  }, []);
  useEffect(() => { recarregar(); }, [recarregar]);
  const sair = useCallback(async () => {
    try { await axios.post("/api/auth/sair"); } catch {}
    window.location.href = "/login";
  }, []);
  return <Ctx.Provider value={{ usuario, carregando, sair, recarregar }}>{children}</Ctx.Provider>;
}

export const useSessao = () => useContext(Ctx);
