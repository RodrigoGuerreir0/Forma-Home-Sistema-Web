"use client";
import { useEffect, useState } from "react";
import axios from "axios";
import { Eye, EyeOff, LogIn, Loader2, Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import LogoFormaHome from "@/components/LogoFormaHome";
import { useMenosMovimento } from "@/lib/movimento";

// só aceita voltar para uma página do próprio sistema
function destino() {
  const v = new URLSearchParams(window.location.search).get("volta") || "/";
  return v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/login") ? v : "/";
}

const PASSO = 170; // ms entre uma camada e a próxima
const CAMADAS = [0, 1, 2, 3, 4, 5]; // 0 = topo, 5 = base

/** Camadas do logo em escala grande, como ilustração do painel escuro. Montam-se como uma impressão 3D: da base para o topo. */
function Camadas({ pronto }) {
  const [montado, setMontado] = useState(false);
  const [impresso, setImpresso] = useState(false);
  useEffect(() => {
    // dois quadros: garante que o bico aparece na base antes de começar a subir
    let a = requestAnimationFrame(() => { a = requestAnimationFrame(() => setMontado(true)); });
    const t = setTimeout(() => setImpresso(true), 200 + CAMADAS.length * PASSO + 300);
    return () => { cancelAnimationFrame(a); clearTimeout(t); };
  }, []);
  return (
    <svg viewBox="0 0 600 520" className="h-full max-h-[460px] w-auto max-w-full" fill="none" aria-hidden="true" data-testid="login-camadas" data-impresso={impresso ? "1" : "0"}>
      {CAMADAS.map((i) => (
        <path key={i} d={`M300 ${120 + i * 52} L560 ${230 + i * 52} L300 ${340 + i * 52} L40 ${230 + i * 52} Z`}
          className="animate-in fade-in slide-in-from-top-4 fill-mode-both duration-500"
          style={{ animationDelay: `${200 + (CAMADAS.length - 1 - i) * PASSO}ms`, transition: "stroke 500ms" }}
          stroke={i === 0 ? (pronto ? "#4ADE80" : "#E8875C") : "#9AA3B5"} strokeOpacity={i === 0 ? 0.9 : 0.5 - i * 0.07} strokeWidth="2" strokeLinejoin="round" />
      ))}
      {/* bico da impressora: sobe junto com as camadas e some no fim */}
      <g style={{
        transform: `translateY(${montado ? 0 : (CAMADAS.length - 1) * 52}px)`,
        transition: `transform ${(CAMADAS.length - 1) * PASSO}ms linear 200ms, opacity 400ms`,
        opacity: montado && !impresso ? 1 : 0,
      }}>
        <line x1="20" y1="230" x2="580" y2="230" stroke="#E8875C" strokeOpacity="0.35" strokeWidth="1.5" strokeDasharray="4 8" />
        <circle cx="300" cy="120" r="5" fill="#E8875C" />
      </g>
      {/* telhado: desenhado por último, como o acabamento da peça */}
      <path d="M300 20 L520 122 L520 230 M300 20 L80 122 L80 230" pathLength="1"
        stroke="#FFFFFF" strokeOpacity="0.85" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round"
        style={{ strokeDasharray: 1, strokeDashoffset: impresso ? 0 : 1, transition: "stroke-dashoffset 900ms ease-out" }} />
    </svg>
  );
}

export default function Login() {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [ver, setVer] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [ok, setOk] = useState(false);
  const [tremer, setTremer] = useState(false);
  const [msg, setMsg] = useState("");
  const menos = useMenosMovimento();

  const entrar = async (e) => {
    e.preventDefault();
    if (enviando || ok) return;
    setMsg("");
    setTremer(false);
    setEnviando(true);
    try {
      await axios.post("/api/auth/login", { email, senha });
      setOk(true);
      // mostra o check por um instante antes de entrar
      setTimeout(() => { window.location.href = destino(); }, menos ? 0 : 650);
    } catch (err) {
      const d = err?.response?.data?.detail;
      setMsg(typeof d === "string" ? d : err?.response ? "Não foi possível entrar. Confira os dados." : "Sem conexão com o sistema. Tente de novo em instantes.");
      setEnviando(false);
      // dois quadros depois, para o tremor recomeçar mesmo em erros seguidos
      requestAnimationFrame(() => requestAnimationFrame(() => setTremer(true)));
    }
  };

  return (
    // a página nunca passa da altura da tela: a ilustração encolhe e, em tela muito baixa, só o formulário rola
    <div className="min-h-dvh lg:h-dvh grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] bg-background">
      {/* painel da marca */}
      <section className="relative hidden lg:flex flex-col overflow-hidden bg-lateral text-white px-12 py-10 xl:p-16">
        <div className="flex items-center gap-3 animate-in fade-in duration-700">
          <LogoFormaHome className="h-11 w-11 text-white" traco={1.4} />
          <div>
            <div className="text-xs font-medium text-lateral-texto">Gestão</div>
            <div className="text-lg font-bold leading-tight">Forma Home</div>
          </div>
        </div>
        <div className="flex-1 min-h-0 flex items-center justify-center py-6"><Camadas pronto={ok} /></div>
        <div className="animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-700" style={{ animationDelay: `${200 + CAMADAS.length * PASSO}ms` }}>
          <h2 className="text-[40px] leading-[1.05] font-extrabold tracking-tight max-w-md">Da impressora ao caixa, num lugar só.</h2>
        </div>
      </section>

      {/* formulário */}
      <main className="flex items-center justify-center p-6 sm:p-10 lg:overflow-y-auto">
        <div className="w-full max-w-[400px] animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-500">
          <div className="lg:hidden flex items-center gap-3 mb-10">
            <span className="grid place-items-center h-12 w-12 rounded-xl bg-lateral text-white"><LogoFormaHome className="h-8 w-8" traco={1.4} /></span>
            <div>
              <div className="text-xs font-medium text-neutro-500">Gestão</div>
              <div className="text-lg font-bold leading-tight text-neutro-900">Forma Home</div>
            </div>
          </div>
          <h1 className="text-[32px] leading-tight font-extrabold tracking-tight text-neutro-900">Entrar</h1>
          <p className="mt-2 text-neutro-500">Use o e-mail e a senha cadastrados pelo administrador.</p>

          <form onSubmit={entrar} className={`mt-8 space-y-5 ${tremer ? "animate-tremer" : ""}`} noValidate
            onAnimationEnd={(e) => { if (e.target === e.currentTarget) setTremer(false); }}
            data-testid="login-form" data-tremendo={tremer ? "1" : "0"}>
            <div className="space-y-2">
              <Label htmlFor="email">E-mail</Label>
              <Input id="email" type="email" autoComplete="username" autoFocus required value={email} disabled={ok}
                onChange={(e) => setEmail(e.target.value)} className="h-11 text-base" placeholder="voce@formahome3d.com.br" data-testid="login-email" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="senha">Senha</Label>
              <div className="relative">
                <Input id="senha" type={ver ? "text" : "password"} autoComplete="current-password" required value={senha} disabled={ok}
                  onChange={(e) => setSenha(e.target.value)} className="h-11 text-base pr-11" data-testid="login-senha" />
                <button type="button" onClick={() => setVer((v) => !v)} aria-label={ver ? "Esconder senha" : "Mostrar senha"}
                  className="absolute right-1 top-1/2 -translate-y-1/2 grid place-items-center h-9 w-9 rounded-md text-neutro-500 hover:text-neutro-900 hover:bg-neutro-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-200">
                  {ver ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            {msg && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700 animate-in fade-in slide-in-from-top-2 duration-300" data-testid="login-erro">{msg}</p>}
            <Button type="submit" disabled={enviando || ok || !email || !senha} data-testid="login-entrar"
              className={`w-full h-11 text-base transition-colors duration-300 ${ok ? "bg-green-600 hover:bg-green-600 disabled:opacity-100" : ""}`}>
              {ok ? (
                <span className="inline-flex items-center gap-2 animate-in zoom-in-50 fade-in duration-300" data-testid="login-sucesso">
                  <Check className="h-5 w-5" strokeWidth={3} /> Tudo certo
                </span>
              ) : (
                <>
                  {enviando ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
                  {enviando ? "Entrando..." : "Entrar"}
                </>
              )}
            </Button>
          </form>
        </div>
      </main>
    </div>
  );
}
