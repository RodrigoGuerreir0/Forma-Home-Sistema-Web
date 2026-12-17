import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AnexosPainel } from "@/components/AnexosPainel";
import { brl, dataBR } from "@/lib/format";

/** Janela com os PDFs anexados a uma conta a pagar (boletos, guias, comprovantes...). */
export function AnexosDialog({ conta, onClose, onChange }) {
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="anexos-dialog">
        <DialogHeader>
          <DialogTitle>Anexos · {conta.descricao}</DialogTitle>
          <DialogDescription>
            Vencimento {dataBR(conta.vencimento)} · {brl(conta.status === "paga" ? conta.valor_pago : conta.valor)}. Guarde aqui o boleto, a guia e o comprovante de pagamento (PDF).
          </DialogDescription>
        </DialogHeader>
        <AnexosPainel caminho={`/fin/contas-pagar/${encodeURIComponent(conta.id)}`} origem="conta_pagar"
          tipoInicial={conta.status === "paga" ? "comprovante" : "boleto"} onChange={onChange} />
      </DialogContent>
    </Dialog>
  );
}
