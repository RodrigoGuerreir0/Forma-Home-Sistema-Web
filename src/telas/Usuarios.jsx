"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, ShieldCheck, Eye, EyeOff } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { PageHeader } from "@/components/PageHeader";
import { useApi, useResource, errMsg } from "@/lib/api";
import { useSessao } from "@/lib/sessao";

const iniciais = (nome) => nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");
const dataBR = (iso) => (iso ? new Date(iso).toLocaleDateString("pt-BR") : "");

function UsuarioDialog({ aberto, usuario, onFechar, onSalvo }) {
  const api = useApi();
  const editando = !!usuario?.id;
  const [f, setF] = useState({ nome: "", email: "", senha: "" });
  const [ver, setVer] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [chave, setChave] = useState(null);
  // preenche o formulário toda vez que o diálogo abre para outro usuário
  const k = aberto ? usuario?.id || "novo" : null;
  if (k !== chave) {
    setChave(k);
    setF({ nome: usuario?.nome || "", email: usuario?.email || "", senha: "" });
    setVer(false);
  }
  const set = (c) => (e) => setF((x) => ({ ...x, [c]: e.target.value }));
  const podeSalvar = f.nome.trim() && f.email.trim() && (editando || f.senha);

  const salvar = async (e) => {
    e.preventDefault();
    setSalvando(true);
    try {
      if (editando) await api("put", `/usuarios/${usuario.id}`, f);
      else await api("post", "/usuarios", f);
      toast.success(editando ? "Usuário atualizado" : "Usuário criado");
      onSalvo();
    } catch (err) { toast.error(errMsg(err)); }
    setSalvando(false);
  };

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && onFechar()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={salvar}>
          <DialogHeader>
            <DialogTitle>{editando ? "Editar usuário" : "Novo usuário"}</DialogTitle>
            <DialogDescription>{editando ? "Deixe a senha em branco para manter a atual." : "A pessoa entra no sistema com este e-mail e senha."}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-5">
            <div className="space-y-1.5">
              <Label htmlFor="u-nome">Nome</Label>
              <Input id="u-nome" value={f.nome} onChange={set("nome")} autoComplete="off" data-testid="usuario-nome" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="u-email">E-mail</Label>
              <Input id="u-email" type="email" value={f.email} onChange={set("email")} autoComplete="off" data-testid="usuario-email" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="u-senha">{editando ? "Nova senha" : "Senha"}</Label>
              <div className="relative">
                <Input id="u-senha" type={ver ? "text" : "password"} value={f.senha} onChange={set("senha")} autoComplete="new-password"
                  placeholder={editando ? "Manter a senha atual" : ""} className="pr-11" data-testid="usuario-senha" />
                <button type="button" onClick={() => setVer((v) => !v)} aria-label={ver ? "Esconder senha" : "Mostrar senha"}
                  className="absolute right-1 top-1/2 -translate-y-1/2 grid place-items-center h-8 w-8 rounded-md text-neutro-500 hover:text-neutro-900 hover:bg-neutro-100">
                  {ver ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="text-xs text-neutro-500">Pelo menos 8 caracteres, com letras e números.</p>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
            <Button type="submit" disabled={!podeSalvar || salvando} data-testid="usuario-salvar">{salvando ? "Salvando..." : editando ? "Salvar" : "Criar usuário"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function Usuarios() {
  const api = useApi();
  const { usuario: eu } = useSessao();
  const { data: usuarios, error, reload } = useResource("/usuarios");
  const [dialogo, setDialogo] = useState(null); // null | {} (novo) | usuario
  const [apagar, setApagar] = useState(null);

  if (eu && eu.papel !== "admin") {
    return (
      <div>
        <PageHeader title="Usuários" />
        <p className="text-sm text-neutro-500">Só administradores podem ver e alterar os usuários.</p>
      </div>
    );
  }

  const confirmarApagar = async () => {
    try {
      await api("delete", `/usuarios/${apagar.id}`);
      toast.success("Usuário apagado");
      reload();
    } catch (err) { toast.error(errMsg(err)); }
    setApagar(null);
  };

  return (
    <div>
      <PageHeader title="Usuários" subtitle="Quem pode entrar no sistema. Só administradores criam e alteram usuários.">
        <Button onClick={() => setDialogo({})} data-testid="usuario-novo"><Plus className="h-4 w-4" />Novo usuário</Button>
      </PageHeader>

      {error && <p className="text-sm text-red-600">{errMsg(error)}</p>}
      {!usuarios && !error && <p className="text-sm text-neutro-500">Carregando...</p>}
      {usuarios && (
        <Card className="shadow-none">
          <CardContent className="p-0">
            <ul className="divide-y">
              {usuarios.map((u) => (
                <li key={u.id} className="flex items-center gap-4 px-4 sm:px-5 py-3.5" data-testid={`usuario-${u.email}`}>
                  <span className={`grid place-items-center h-10 w-10 shrink-0 rounded-full text-sm font-bold ${u.papel === "admin" ? "bg-lateral text-white" : "bg-brand-50 text-brand-700"}`}>
                    {iniciais(u.nome)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-semibold text-neutro-900 truncate">{u.nome}</span>
                      {u.papel === "admin" && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-argila-200 bg-argila-50 px-2 py-0.5 text-[11px] font-semibold text-argila-800">
                          <ShieldCheck className="h-3 w-3" />Administrador
                        </span>
                      )}
                      {u.id === eu?.id && <span className="text-xs text-neutro-500">(você)</span>}
                    </div>
                    <div className="text-sm text-neutro-500 truncate">{u.email}</div>
                  </div>
                  <span className="hidden md:block text-xs text-neutro-500 whitespace-nowrap">desde {dataBR(u.criado_em)}</span>
                  <div className="flex shrink-0 gap-1">
                    <Button variant="ghost" size="icon" onClick={() => setDialogo(u)} aria-label={`Editar ${u.nome}`} title="Editar"><Pencil className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" onClick={() => setApagar(u)} disabled={u.id === eu?.id}
                      aria-label={`Apagar ${u.nome}`} title={u.id === eu?.id ? "Você não pode apagar o seu próprio usuário" : "Apagar"}
                      className="text-neutro-500 hover:text-red-600"><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <UsuarioDialog aberto={!!dialogo} usuario={dialogo} onFechar={() => setDialogo(null)} onSalvo={() => { setDialogo(null); reload(); }} />

      <AlertDialog open={!!apagar} onOpenChange={(v) => !v && setApagar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Apagar {apagar?.nome}?</AlertDialogTitle>
            <AlertDialogDescription>A pessoa perde o acesso ao sistema na hora. Os lançamentos que ela fez continuam.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmarApagar} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Apagar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
