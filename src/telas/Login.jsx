"use client";
import { useState } from "react";
import axios from "axios";
import { Eye, EyeOff, LogIn, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import LogoFormaHome from "@/components/LogoFormaHome";

// só aceita voltar para uma página do próprio sistema
function destino() {
  const v = new URLSearchParams(window.location.search).get("volta") || "/";
  return v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/login") ? v : "/";
}

/** Camadas do logo em escala grande, como ilustração do painel escuro. */
function Camadas() {
  return (
    <svg viewBox="0 0 600 520" className="w-full max-w-[520px] h-auto" fill="none" aria-hidden="true">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <path key={i} d={`M300 ${120 + i * 52} L560 ${230 + i * 52} L300 ${340 + i * 52} L40 ${230 + i * 52} Z`}
          stroke={i === 0 ? "#E8875C" : "#9AA3B5"} strokeOpacity={i === 0 ? 0.9 : 0.5 - i * 0.07} strokeWidth="2" strokeLinejoin="round" />
      ))}
      <path d="M300 20 L520 122 L520 230 M300 20 L80 122 L80 230" stroke="#FFFFFF" strokeOpacity="0.85" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export default function Login() {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [ver, setVer] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [msg, setMsg] = useState("");

  const entrar = async (e) => {
    e.preventDefault();
    setMsg("");
    setEnviando(true);
    try {
      await axios.post("/api/auth/login", { email, senha });
      window.location.href = destino();
    } catch (err) {
      const d = err?.response?.data?.detail;
      setMsg(typeof d === "string" ? d : err?.response ? "Não foi possível entrar. Confira os dados." : "Sem conexão com o sistema. Tente de novo em instantes.");
      setEnviando(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] bg-background">
      {/* painel da marca */}
      <section className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-lateral text-white p-12 xl:p-16">
        <div className="flex items-center gap-3">
          <LogoFormaHome className="h-11 w-11 text-white" traco={1.4} />
          <div>
            <div className="text-xs font-medium text-lateral-texto">Gestão</div>
            <div className="text-lg font-bold leading-tight">Forma Home</div>
          </div>
        </div>
        <div className="flex justify-center py-8"><Camadas /></div>
        <div>
          <h2 className="text-[40px] leading-[1.05] font-extrabold tracking-tight max-w-md">Da impressora ao caixa, num lugar só.</h2>
          <p className="mt-4 text-lateral-texto max-w-md">Estoque, produção, vendas e financeiro da Forma Home.</p>
        </div>
      </section>

      {/* formulário */}
      <main className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[400px]">
          <div className="lg:hidden flex items-center gap-3 mb-10">
            <span className="grid place-items-center h-12 w-12 rounded-xl bg-lateral text-white"><LogoFormaHome className="h-8 w-8" traco={1.4} /></span>
            <div>
              <div className="text-xs font-medium text-neutro-500">Gestão</div>
              <div className="text-lg font-bold leading-tight text-neutro-900">Forma Home</div>
            </div>
          </div>
          <h1 className="text-[32px] leading-tight font-extrabold tracking-tight text-neutro-900">Entrar</h1>
          <p className="mt-2 text-neutro-500">Use o e-mail e a senha cadastrados pelo administrador.</p>

          <form onSubmit={entrar} className="mt-8 space-y-5" noValidate>
            <div className="space-y-2">
              <Label htmlFor="email">E-mail</Label>
              <Input id="email" type="email" autoComplete="username" autoFocus required value={email}
                onChange={(e) => setEmail(e.target.value)} className="h-11 text-base" placeholder="voce@formahome3d.com.br" data-testid="login-email" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="senha">Senha</Label>
              <div className="relative">
                <Input id="senha" type={ver ? "text" : "password"} autoComplete="current-password" required value={senha}
                  onChange={(e) => setSenha(e.target.value)} className="h-11 text-base pr-11" data-testid="login-senha" />
                <button type="button" onClick={() => setVer((v) => !v)} aria-label={ver ? "Esconder senha" : "Mostrar senha"}
                  className="absolute right-1 top-1/2 -translate-y-1/2 grid place-items-center h-9 w-9 rounded-md text-neutro-500 hover:text-neutro-900 hover:bg-neutro-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-200">
                  {ver ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            {msg && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700" data-testid="login-erro">{msg}</p>}
            <Button type="submit" className="w-full h-11 text-base" disabled={enviando || !email || !senha} data-testid="login-entrar">
              {enviando ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
              {enviando ? "Entrando..." : "Entrar"}
            </Button>
          </form>
          <p className="mt-8 text-xs text-neutro-500">Esqueceu a senha? Peça para um administrador trocar.</p>
        </div>
      </main>
    </div>
  );
}
