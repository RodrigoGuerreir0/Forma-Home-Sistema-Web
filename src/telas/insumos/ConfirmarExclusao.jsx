"use client";
import { useState } from "react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useApi, errMsg } from "@/lib/api";

export function ConfirmarExclusao({ insumo, onClose, onDone }) {
  const api = useApi();
  const [saving, setSaving] = useState(false);
  const excluir = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api("delete", `/insumos/${insumo.id}`);
      toast.success(`Insumo "${insumo.nome}" excluído`);
      onDone();
    } catch (err) {
      toast.error(errMsg(err));
      onClose();
    } finally {
      setSaving(false);
    }
  };
  return (
    <AlertDialog open onOpenChange={(o) => !o && onClose()}>
      <AlertDialogContent data-testid="excluir-insumo-dialog">
        <AlertDialogHeader>
          <AlertDialogTitle>Deseja realmente excluir este insumo?</AlertDialogTitle>
          <AlertDialogDescription>
            <b>{insumo.nome}</b> será excluído definitivamente. Só é possível excluir insumos que não estão em nenhuma ficha técnica
            e não têm entradas de nota nem baixas.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel data-testid="excluir-insumo-cancelar">Cancelar</AlertDialogCancel>
          <AlertDialogAction className="bg-red-600 hover:bg-red-700" disabled={saving} onClick={excluir} data-testid="excluir-insumo-confirmar">
            {saving ? "Excluindo…" : "Sim, excluir"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
