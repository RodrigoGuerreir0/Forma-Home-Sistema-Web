import { redirect } from "next/navigation";

// Ao clicar em "Produção", abre direto a primeira aba
export default function Page() {
  redirect("/producao/impressoras");
}
