import "./globals.css";
import Shell from "@/components/Shell";

export const metadata = {
  title: "Gestão Forma Home",
  description: "Estoque, CMV e financeiro da Forma Home",
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR">
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
