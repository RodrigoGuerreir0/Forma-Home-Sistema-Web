import { redirect } from "next/navigation";

// Ao clicar em "Fiscal", abre direto a primeira aba
export default function Page() {
  redirect("/fiscal/notas");
}
