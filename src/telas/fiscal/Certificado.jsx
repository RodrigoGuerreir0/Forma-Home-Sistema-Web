import { useRef, useState } from "react";
import { ShieldCheck, ShieldAlert, Upload, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApi, useResource, errMsg } from "@/lib/api";
import { dataBR } from "@/lib/format";
import { useEdicao } from "@/lib/edicao";

export const fmtCnpj = (c) => (c && c.length === 14 ? c.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5") : c || "");

const lerBase64 = (arquivo) =>
  new Promise((ok, falha) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(",")[1] || "");
    r.onerror = () => falha(r.error);
    r.readAsDataURL(arquivo);
  });

export default function Certificado() {
  const api = useApi();
  const podeEditar = useEdicao();
  const { data: c, reload } = useResource("/fiscal/certificado");
  const [trocar, setTrocar] = useState(false);
  const [arquivo, setArquivo] = useState(null);
  const [senha, setSenha] = useState("");
  const [uf, setUf] = useState("");
  const [salvando, setSalvando] = useState(false);
  const input = useRef(null);
  if (!c) return <p className="text-sm text-neutro-500">Carregando...</p>;
  const mostrarForm = podeEditar && (!c.configurado || trocar);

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
    if (!window.confirm("Remover o certificado do sistema? A busca de notas para de funcionar até cadastrar outro.")) return;
    try {
      await api("delete", "/fiscal/certificado");
      toast.success("Certificado removido");
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const vencendo = c.dias_para_vencer != null && c.dias_para_vencer <= 30;
  return (
    <div className="max-w-2xl space-y-4">
      {c.configurado && (
        <Card className={`shadow-none p-5 ${vencendo ? "border-amber-300 bg-amber-50/50" : ""}`} data-testid="cert-atual">
          <div className="flex items-start gap-3">
            {vencendo ? <ShieldAlert className="h-6 w-6 text-amber-600 shrink-0" /> : <ShieldCheck className="h-6 w-6 text-green-700 shrink-0" />}
            <div className="min-w-0 flex-1">
              <div className="font-semibold">{c.titular}</div>
              <div className="text-sm text-neutro-600">CNPJ {fmtCnpj(c.cnpj)} · Estado: {c.uf}</div>
              <div className={`text-sm ${vencendo ? "text-amber-800 font-medium" : "text-neutro-600"}`}>
                Válido até {dataBR(c.validade)} {c.dias_para_vencer >= 0 ? `(${c.dias_para_vencer} dias)` : "(vencido)"}
              </div>
            </div>
            {podeEditar && <div className="flex gap-2 shrink-0">
              <Button variant="outline" size="sm" onClick={() => setTrocar(!trocar)} data-testid="cert-trocar">{trocar ? "Cancelar" : "Trocar"}</Button>
              <Button variant="ghost" size="sm" className="text-red-700" onClick={remover} data-testid="cert-remover">Remover</Button>
            </div>}
          </div>
        </Card>
      )}
      {!podeEditar && !c.configurado && (
        <p className="text-sm text-neutro-600 rounded-md border bg-card px-4 py-3" data-testid="cert-so-ver">Nenhum certificado cadastrado. Seu acesso a esta aba é só para visualizar. Para cadastrar, peça a um administrador para liberar a edição.</p>
      )}
      {mostrarForm && (
        <Card className="shadow-none p-5 space-y-4" data-testid="cert-form">
          <div>
            <div className="font-semibold flex items-center gap-2"><KeyRound className="h-4 w-4 text-brand-700" />{c.configurado ? "Trocar certificado" : "Cadastrar certificado digital A1"}</div>
            <p className="text-sm text-neutro-500 mt-1">Use o arquivo do certificado e-CNPJ A1 da empresa (.pfx ou .p12) e a senha dele. O sistema usa o certificado só para buscar as notas emitidas contra o seu CNPJ. Tudo fica guardado no seu computador e a senha é gravada cifrada.</p>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-neutro-600">Arquivo do certificado</Label>
            <button type="button" onClick={() => input.current?.click()} className="w-full rounded-md border-2 border-dashed border-neutro-300 bg-neutro-50 px-4 py-4 text-sm hover:border-neutro-400 flex items-center justify-center gap-2" data-testid="cert-arquivo">
              <Upload className="h-4 w-4 text-brand-700" />{arquivo ? arquivo.name : "Clique para escolher o arquivo .pfx ou .p12"}
            </button>
            <input ref={input} type="file" accept=".pfx,.p12,application/x-pkcs12" className="hidden" onChange={(e) => setArquivo(e.target.files?.[0] || null)} />
          </div>
          <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
            <div className="space-y-1.5">
              <Label className="text-xs text-neutro-600">Senha do certificado</Label>
              <Input type="password" autoComplete="off" value={senha} onChange={(e) => setSenha(e.target.value)} data-testid="cert-senha" />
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
