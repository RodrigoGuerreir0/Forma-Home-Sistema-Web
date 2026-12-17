import { useEffect } from "react";
import axios from "axios";
import { toast } from "sonner";
import { useResource, errMsg } from "@/lib/api";

const EVENTO = "categorias-mudaram";

/** Cadastra uma categoria nova (usada nas listas de escolha) e avisa todas as telas abertas. Devolve o id ou null. */
export async function criarCategoria(nome) {
  try {
    const { data } = await axios.post("/api/fin/categorias", { nome });
    toast.success(`Categoria "${data.nome}" cadastrada`);
    window.dispatchEvent(new Event(EVENTO));
    return data.id;
  } catch (e) {
    toast.error(errMsg(e));
    return null;
  }
}

/** Lista de categorias que se atualiza sozinha quando uma nova é cadastrada em qualquer lugar. */
export function useCategorias() {
  const r = useResource("/fin/categorias");
  const { reload } = r;
  useEffect(() => {
    const f = () => reload();
    window.addEventListener(EVENTO, f);
    return () => window.removeEventListener(EVENTO, f);
  }, [reload]);
  return r;
}
