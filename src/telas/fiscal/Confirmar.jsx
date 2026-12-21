"use client";
import { useCallback, useRef, useState } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

/**
 * Pergunta com AlertDialog no lugar do window.confirm.
 *   const [confirmar, dialogo] = useConfirmar();
 *   if (await confirmar({ titulo, texto, botao, perigo })) ...
 *   return <>{dialogo}...</>
 */
export function useConfirmar() {
  const [pedido, setPedido] = useState(null);
  const resolver = useRef(null);

  const confirmar = useCallback((opts) => new Promise((ok) => {
    resolver.current?.(false);
    resolver.current = ok;
    setPedido(opts);
  }), []);

  const responder = (v) => {
    resolver.current?.(v);
    resolver.current = null;
    setPedido(null);
  };

  const dialogo = (
    <AlertDialog open={!!pedido} onOpenChange={(o) => { if (!o) responder(false); }}>
      <AlertDialogContent data-testid={pedido?.testid || "confirmar-dialogo"}>
        <AlertDialogHeader>
          <AlertDialogTitle>{pedido?.titulo}</AlertDialogTitle>
          <AlertDialogDescription className="whitespace-pre-line">{pedido?.texto}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => responder(false)} data-testid="confirmar-cancelar">{pedido?.cancelar || "Cancelar"}</AlertDialogCancel>
          <AlertDialogAction onClick={() => responder(true)} data-testid="confirmar-ok"
            className={pedido?.perigo ? "bg-red-600 text-white hover:bg-red-700" : ""}>
            {pedido?.botao || "Confirmar"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  return [confirmar, dialogo];
}
