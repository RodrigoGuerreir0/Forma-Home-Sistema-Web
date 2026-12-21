import { useRef, useState } from "react";
import { ShieldCheck, ShieldAlert, ShieldX, Upload, KeyRound, FileKey2, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Anel } from "@/components/Anel";
import { Contador } from "@/components/Contador";
import { EstadoErro } from "@/components/Estado";
import { useApi, useResource, errMsg } from "@/lib/api";
import { dataBR } from "@/lib/format";
import { useEdicao } from "@/lib/edicao";
import { useConfirmar } from "@/telas/fiscal/Confirmar";

export const fmtCnpj = (c) => (c && c.length === 14 ? c.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5") : c || "");

const lerBase64 = (arquivo) =>
  new Promise((ok, falha) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(",")[1] || "");
    r.onerror = () => falha(r.error);
    r.readAsDataURL(arquivo);
  });

const VIDA = 365; // o certificado A1 vale 1 ano
const ehCertificado = (f) => /\.(pfx|p12)$/i.test(f?.name || "");

/** Cor e texto do crachá conforme os dias que faltam para vencer. */
function saude(dias) {
  if (dias == null) return { cor: "stroke-neutro-300", texto: "text-neutro-600", rotulo: "Sem validade", selo: "bg-neutro-100 text-neutro-700", icone: ShieldCheck, cartao: "" };
  if (dias < 0) return { cor: "stroke-red-500", texto: "text-red-700", rotulo: "Vencido", selo: "bg-red-100 text-red-800", icone: ShieldX, cartao: "border-red-300 from-red-50" };
  if (dias <= 30) return { cor: "stroke-amber-500", texto: "text-amber-700", rotulo: "Vence em breve", selo: "bg-amber-100 text-amber-800", icone: ShieldAlert, cartao: "border-amber-300 from-amber-50" };
  if (dias <= 60) return { cor: "stroke-amber-400", texto: "text-amber-700", rotulo: "Renove logo", selo: "bg-amber-50 text-amber-800", icone: ShieldCheck, cartao: "from-amber-50/60" };
  return { cor: "stroke-green-500", texto: "text-green-700", rotulo: "Em dia", selo: "bg-green-100 text-green-800", icone: ShieldCheck, cartao: "from-green-50/70" };
}

/** Arrastar um arquivo por cima: devolve props para o elemento e se está arrastando agora. */
function useSoltarArquivo(ativo, onArquivo) {
  const [arrastando, setArrastando] = useState(false);
  const fundo = useRef(0);
  if (!ativo) return [{}, false];
  return [{
    onDragEnter: (e) => { e.preventDefault(); fundo.current++; setArrastando(true); },
    onDragOver: (e) => e.preventDefault(),
    onDragLeave: () => { fundo.current = Math.max(0, fundo.current - 1); if (!fundo.current) setArrastando(false); },
    onDrop: (e) => {
      e.preventDefault(); fundo.current = 0; setArrastando(false);
      const f = e.dataTransfer.files?.[0];
      if (!f) return;
      if (!ehCertificado(f)) return toast.error("Use o arquivo do certificado A1 (.pfx ou .p12).");
      onArquivo(f);
    },
  }, arrastando];
}

function Cracha({ c, podeEditar, trocar, onTrocar, onRemover, onArquivo }) {
  const s = saude(c.dias_para_vencer);
  const dias = c.dias_para_vencer ?? 0;
  const [soltar, arrastando] = useSoltarArquivo(podeEditar, onArquivo);
  const Ic = s.icone;
  return (
    <div {...soltar} data-testid="cert-atual"
      className={`relative overflow-hidden rounded-3xl border bg-gradient-to-br to-white p-5 pt-8 shadow-sm animate-in fade-in zoom-in-95 duration-500 ${s.cartao || "from-neutro-50"}`}>
      <span aria-hidden className="absolute top-3 left-1/2 -translate-x-1/2 h-1.5 w-14 rounded-full bg-neutro-200 shadow-inner" />
      <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-center sm:text-left">
        <Anel partes={[{ valor: Math.max(0, Math.min(VIDA, dias)), cor: s.cor }]} total={VIDA} tamanho="h-28 w-28" espessura={3}
          rotulo={dias >= 0 ? `${dias} dias de validade restantes` : "Certificado vencido"}>
          <span className="flex flex-col items-center leading-none" data-testid="cert-dias">
            {dias >= 0 ? <>
              <Contador valor={dias} className={`text-3xl font-bold ${s.texto}`} />
              <span className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-neutro-500">dias</span>
            </> : <ShieldX className="h-9 w-9 text-red-500" />}
          </span>
        </Anel>
        <div className="min-w-0 flex-1 space-y-1">
          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${s.selo}`} data-testid="cert-saude">
            <Ic className="h-3.5 w-3.5" />{s.rotulo}
          </span>
          <div className="text-lg font-bold leading-snug break-words">{c.titular}</div>
          <div className="text-sm text-neutro-600 tnum">CNPJ {fmtCnpj(c.cnpj)} · Estado: {c.uf}</div>
          <div className={`text-sm ${dias <= 30 ? `${s.texto} font-medium` : "text-neutro-600"}`}>
            Válido até {dataBR(c.validade)} {c.dias_para_vencer >= 0 ? `(${c.dias_para_vencer} dias)` : "(vencido)"}
          </div>
        </div>
      </div>
      {podeEditar && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-dashed pt-3">
          <span className="text-xs text-neutro-500 flex items-center gap-1"><Upload className="h-3.5 w-3.5" />Para trocar, arraste o novo .pfx até aqui</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={onTrocar} data-testid="cert-trocar"><RefreshCw className="h-4 w-4" />{trocar ? "Cancelar" : "Trocar"}</Button>
            <Button variant="ghost" size="sm" className="text-red-700 hover:bg-red-50 hover:text-red-800" onClick={onRemover} data-testid="cert-remover"><Trash2 className="h-4 w-4" />Remover</Button>
          </div>
        </div>
      )}
      {arrastando && (
        <div className="absolute inset-0 grid place-items-center rounded-3xl border-2 border-dashed border-brand-400 bg-brand-50/90 backdrop-blur-sm animate-in fade-in zoom-in-95 duration-200 pointer-events-none" data-testid="cert-soltar">
          <span className="flex flex-col items-center gap-2 text-brand-800 font-semibold">
            <FileKey2 className="h-8 w-8 motion-safe:animate-bounce" />Solte o novo certificado
          </span>
        </div>
      )}
    </div>
  );
}

export default function Certificado() {
  const api = useApi();
  const podeEditar = useEdicao();
  const { data: c, error, reload } = useResource("/fiscal/certificado");
  const [trocar, setTrocar] = useState(false);
  const [arquivo, setArquivo] = useState(null);
  const [senha, setSenha] = useState("");
  const [uf, setUf] = useState("");
  const [salvando, setSalvando] = useState(false);
  const input = useRef(null);
  const senhaRef = useRef(null);
  const [confirmar, dialogo] = useConfirmar();
  const [soltarForm, arrastandoForm] = useSoltarArquivo(podeEditar, (f) => escolher(f));

  if (error) return <div className="max-w-2xl"><EstadoErro erro={error} onTentar={reload} /></div>;
  if (!c) return (
    <div className="max-w-2xl rounded-3xl border bg-card p-5 flex items-center gap-4">
      <Skeleton className="h-28 w-28 rounded-full" />
      <div className="flex-1 space-y-2"><Skeleton className="h-4 w-1/3" /><Skeleton className="h-5 w-2/3" /><Skeleton className="h-3.5 w-1/2" /></div>
    </div>
  );
  const mostrarForm = podeEditar && (!c.configurado || trocar);

  function escolher(f) {
    setArquivo(f);
    setTrocar(true);
    setTimeout(() => senhaRef.current?.focus(), 50);
  }

  const salvar = async () => {
    if (!arquivo) return toast.error("Escolha o arquivo do certificado (.pfx ou .p12)");
    if (!senha) return toast.error("Informe a senha do certificado");
    setSalvando(true);
    try {
      await api("post", "/fiscal/certificado", { arquivo: await lerBase64(arquivo), senha, uf: uf || c.uf || "SP" });
      toast.success("Certificado cadastrado");
      setArquivo(null); setSenha(""); setTrocar(false);
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setSalvando(false);
    }
  };

  const remover = async () => {
    const ok = await confirmar({
      titulo: "Remover o certificado?", texto: "A busca de notas para de funcionar até cadastrar outro.",
      botao: "Remover certificado", perigo: true, testid: "cert-remover-dialogo",
    });
    if (!ok) return;
    try {
      await api("delete", "/fiscal/certificado");
      toast.success("Certificado removido");
      setTrocar(false);
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  return (
    <div className="max-w-2xl space-y-4">
      {dialogo}
      {c.configurado && (
        <Cracha c={c} podeEditar={podeEditar} trocar={trocar} onArquivo={escolher} onRemover={remover}
          onTrocar={() => { setTrocar(!trocar); if (trocar) setArquivo(null); }} />
      )}
      {!podeEditar && !c.configurado && (
        <p className="text-sm text-neutro-600 rounded-md border bg-card px-4 py-3" data-testid="cert-so-ver">Nenhum certificado cadastrado. Seu acesso a esta aba é só para visualizar. Para cadastrar, peça a um administrador para liberar a edição.</p>
      )}
      {mostrarForm && (
        <Card className="shadow-none p-5 space-y-4 rounded-2xl animate-in fade-in slide-in-from-top-2 duration-300" data-testid="cert-form">
          <div>
            <div className="font-semibold flex items-center gap-2"><KeyRound className="h-4 w-4 text-brand-700" />{c.configurado ? "Trocar certificado" : "Cadastrar certificado digital A1"}</div>
            <p className="text-sm text-neutro-500 mt-1">Use o arquivo do certificado e-CNPJ A1 da empresa (.pfx ou .p12) e a senha dele. O sistema usa o certificado só para buscar as notas emitidas contra o seu CNPJ. Tudo fica guardado no seu computador e a senha é gravada cifrada.</p>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-neutro-600">Arquivo do certificado</Label>
            <button type="button" {...soltarForm} onClick={() => input.current?.click()} data-testid="cert-arquivo"
              className={`w-full rounded-xl border-2 border-dashed px-4 py-5 text-sm flex items-center justify-center gap-2 transition-colors
                ${arrastandoForm ? "border-brand-400 bg-brand-50 text-brand-800" : arquivo ? "border-green-300 bg-green-50 text-green-800" : "border-neutro-300 bg-neutro-50 hover:border-neutro-400"}`}>
              {arquivo ? <FileKey2 className="h-4 w-4 text-green-700 animate-in zoom-in-50 spin-in-12 duration-300" /> : <Upload className="h-4 w-4 text-brand-700" />}
              <span className="truncate">{arquivo ? arquivo.name : arrastandoForm ? "Solte o arquivo aqui" : "Clique ou arraste o arquivo .pfx ou .p12"}</span>
            </button>
            <input ref={input} type="file" accept=".pfx,.p12,application/x-pkcs12" className="hidden" onChange={(e) => setArquivo(e.target.files?.[0] || null)} />
          </div>
          <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
            <div className="space-y-1.5">
              <Label className="text-xs text-neutro-600">Senha do certificado</Label>
              <Input ref={senhaRef} type="password" autoComplete="off" value={senha} onChange={(e) => setSenha(e.target.value)} data-testid="cert-senha" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-neutro-600">Estado da empresa</Label>
              <Select value={uf || c.uf || "SP"} onValueChange={setUf}>
                <SelectTrigger data-testid="cert-uf"><SelectValue /></SelectTrigger>
                <SelectContent>{(c.ufs || ["SP"]).map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex justify-end"><Button onClick={salvar} disabled={salvando} data-testid="cert-salvar">{salvando ? "Conferindo..." : "Salvar certificado"}</Button></div>
        </Card>
      )}
    </div>
  );
}
