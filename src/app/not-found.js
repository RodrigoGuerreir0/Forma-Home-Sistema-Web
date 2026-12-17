import Link from "next/link";

export default function NaoEncontrado() {
  return (
    <div className="py-16 text-center">
      <h1 className="text-xl font-semibold">Página não encontrada</h1>
      <Link href="/" className="mt-4 inline-block text-brand-700 underline">Voltar ao Dashboard</Link>
    </div>
  );
}
