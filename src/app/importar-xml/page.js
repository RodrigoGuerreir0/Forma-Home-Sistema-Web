import { redirect } from "next/navigation";

// Endereço antigo: agora a tela fica dentro de Fiscal
export default function Page() {
  redirect("/fiscal/importar-xml");
}
