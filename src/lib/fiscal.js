import { toast } from "sonner";
import { errMsg } from "@/lib/api";

const AVISO_CONFIRMACAO =
  "A SEFAZ só aceita a \"Ciência\" até 10 dias depois da emissão, e esta nota é mais antiga.\n\n" +
  "Para liberar o XML completo, é preciso registrar a \"Confirmação da Operação\". Ela informa à SEFAZ que a compra " +
  "aconteceu e que você recebeu a mercadoria, e não pode ser desfeita.\n\n" +
  "Só confirme se você realmente comprou e recebeu esta nota.\n\nRegistrar a Confirmação da Operação agora?";

/** Pede o XML completo de uma NF-e (Ciência; se fora do prazo, pergunta antes de usar a Confirmação). Retorna true se mudou algo. */
export async function pedirXmlCompleto(api, docId) {
  try {
    let r = await api("post", `/fiscal/documentos/${docId}/ciencia`, { evento: "ciencia" });
    if (r.precisa_confirmacao) {
      if (!window.confirm(AVISO_CONFIRMACAO)) {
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
