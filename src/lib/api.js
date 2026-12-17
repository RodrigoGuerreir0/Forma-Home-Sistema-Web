import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";

// O Next.js repassa /api para a API NestJS (veja next.config.mjs)
const API = "/api";

export function useApi() {
  return useCallback(async (method, path, data, params, config) => {
    const res = await axios({ method, url: `${API}${path}`, data, params, ...config });
    return res.data;
  }, []);
}

export function useResource(path, params) {
  const api = useApi();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const key = JSON.stringify(params || {});
  const ultimo = useRef(0); // só a resposta do pedido mais recente vale (uma resposta lenta e antiga não sobrescreve a nova)
  const reload = useCallback(async () => {
    if (!path) return;
    const n = ++ultimo.current;
    try {
      const r = await api("get", path, null, JSON.parse(key));
      if (n !== ultimo.current) return;
      setData(r);
      setError(null);
    } catch (e) {
      if (n === ultimo.current) setError(e);
    }
  }, [api, path, key]);
  useEffect(() => {
    reload();
  }, [reload]);
  return { data, error, reload };
}

export function errMsg(e) {
  const d = e?.response?.data?.detail;
  if (typeof d === "string") return d;
  if (Array.isArray(d)) return "Dados inválidos. Confira os campos.";
  if (!e?.response) return "Sem conexão com a API. Confira se o sistema está ligado (INICIAR.bat).";
  return "Erro inesperado. Tente novamente.";
}
