import { toast } from "sonner";
import { errMsg } from "@/lib/api";

export const AVISO_CONFIRMACAO =
  "A SEFAZ só aceita a \"Ciência\" até 10 dias depois da emissão, e esta nota é mais antiga.\n\n" +
  "Para liberar o XML completo, é preciso registrar a \"Confirmação da Operação\". Ela informa à SEFAZ que a compra " +
  "aconteceu e que você recebeu a mercadoria, e não pode ser desfeita.\n\n" +
  "Só confirme se você realmente comprou e recebeu esta nota.\n\nRegistrar a Confirmação da Operação agora?";

const confirmarNativo = async () => window.confirm(AVISO_CONFIRMACAO);

/**
 * Pede o XML completo sem mostrar nada (usado no lote). Nunca registra a Confirmação da Operação sozinho.
 * Devolve { situacao: "completo" | "pedido" | "confirmar" | "erro", mensagem }.
 */
export async function pedirXmlSemAviso(api, docId) {
  try {
    const r = await api("post", `/fiscal/documentos/${docId}/ciencia`, { evento: "ciencia" });
    if (r.precisa_confirmacao) return { situacao: "confirmar", mensagem: r.mensagem };
    return { situacao: r.xml_completo ? "completo" : "pedido", mensagem: r.mensagem };
  } catch (e) {
    return { situacao: "erro", mensagem: errMsg(e) };
  }
}

/**
 * Pede o XML completo de uma NF-e (Ciência; se fora do prazo, pergunta antes de usar a Confirmação). Retorna true se mudou algo.
 * confirmar: função assíncrona que pergunta ao usuário (padrão: window.confirm). Use a do AlertDialog da tela quando houver.
 */
export async function pedirXmlCompleto(api, docId, { confirmar = confirmarNativo } = {}) {
  try {
    let r = await api("post", `/fiscal/documentos/${docId}/ciencia`, { evento: "ciencia" });
    if (r.precisa_confirmacao) {
      if (!(await confirmar())) {
        toast.info("Nada foi enviado. Se preferir, peça o XML ao fornecedor e use Fiscal › Importar XML.", { duration: 9000 });
        return false;
      }
      r = await api("post", `/fiscal/documentos/${docId}/ciencia`, { evento: "confirmacao" });
    }
    if (r.xml_completo) toast.success(r.mensagem);
    else toast.info(r.mensagem, { duration: 9000 });
    return true;
  } catch (e) {
    toast.error(errMsg(e), { duration: 9000 });
    return false;
  }
}

/** Etapa da nota no funil: "resumo" (só resumo), "pronta" (XML completo, falta estoque), "estoque" (importada) ou null (NFS-e, cancelada...). */
export function etapaNota(d) {
  if (d.tipo !== "nfe") return null;
  if (d.importada) return "estoque";
  if (d.situacao !== "autorizada") return null;
  return d.resumo ? "resumo" : "pronta";
}
