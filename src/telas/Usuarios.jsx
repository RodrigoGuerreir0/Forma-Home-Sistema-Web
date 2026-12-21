"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, ShieldCheck, Eye, EyeOff } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { PageHeader } from "@/components/PageHeader";
import { useApi, useResource, errMsg } from "@/lib/api";
import { useSessao } from "@/lib/sessao";
import { AREAS, TODAS_CHAVES } from "@/lib/permissoes";

const iniciais = (nome) => nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");
const dataBR = (iso) => (iso ? new Date(iso).toLocaleDateString("pt-BR") : "");

const NIVEIS = [
  { id: "nenhum", label: "Não vê", ativo: "bg-white text-neutro-700 shadow-sm" },
  { id: "ver", label: "Ver", ativo: "bg-brand-600 text-white shadow-sm" },
  { id: "editar", label: "Editar", ativo: "bg-green-600 text-white shadow-sm" },
];

/** Nível do usuário numa aba: "nenhum", "ver" (só consulta) ou "editar". */
const nivelDe = (f, c) => (f.edicao.includes(c) ? "editar" : f.permissoes.includes(c) ? "ver" : "nenhum");

/** "Produção (2 de 6, só ver), Fiscal" — resumo do que o usuário vê e edita, para a lista. */
function resumoAcesso(permissoes, edicao) {
  return AREAS.map((a) => {
    const vistas = a.abas.filter((x) => permissoes.includes(x.chave) || edicao.includes(x.chave));
    if (!vistas.length) return null;
    const editaveis = vistas.filter((x) => edicao.includes(x.chave)).length;
    const notas = [];
    if (vistas.length < a.abas.length) notas.push(`${vistas.length} de ${a.abas.length}`);
    if (!editaveis) notas.push("só ver");
    else if (editaveis < vistas.length) notas.push(`edita ${editaveis}`);
    return notas.length ? `${a.label} (${notas.join(", ")})` : a.label;
  }).filter(Boolean);
}

/** Três botões lado a lado: Não vê / Ver / Editar. valor null = abas da área em níveis diferentes. */
function SeletorNivel({ valor, onChange, testid, rotulo }) {
  return (
    <div role="radiogroup" aria-label={rotulo} className="inline-flex shrink-0 rounded-md border bg-neutro-100 p-0.5">
      {NIVEIS.map((n) => (
        <button key={n.id} type="button" role="radio" aria-checked={valor === n.id} onClick={() => onChange(n.id)}
          data-testid={`${testid}-${n.id}`}
          className={`h-7 px-2.5 rounded text-xs font-medium transition-colors ${valor === n.id ? n.ativo : "text-neutro-500 hover:text-neutro-900"}`}>
          {n.label}
        </button>
      ))}
    </div>
  );
}

/** Áreas e abas, cada uma com o nível de acesso. Mudar o nível da área muda todas as abas dela. */
function EditorPermissoes({ valor, onChange }) {
  const definir = (chaves, nivel) => {
    const ver = new Set(valor.permissoes), edita = new Set(valor.edicao);
    for (const c of chaves) {
      ver.delete(c); edita.delete(c);
      if (nivel !== "nenhum") ver.add(c);
      if (nivel === "editar") edita.add(c);
    }
    onChange({ permissoes: TODAS_CHAVES.filter((c) => ver.has(c)), edicao: TODAS_CHAVES.filter((c) => edita.has(c)) });
  };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-sm font-medium">O que pode ver e editar</span>
          <p className="text-xs text-neutro-500">Ver: só consulta. Editar: consulta e também cria, altera e apaga.</p>
        </div>
        <div className="flex gap-1">
          <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={() => definir(TODAS_CHAVES, "ver")} data-testid="perm-tudo-ver">Ver tudo</Button>
          <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={() => definir(TODAS_CHAVES, "editar")} data-testid="perm-tudo">Editar tudo</Button>
          <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={() => definir(TODAS_CHAVES, "nenhum")} data-testid="perm-nada">Tirar tudo</Button>
        </div>
      </div>
      <div className="space-y-2">
        {AREAS.map((a) => {
          const chaves = a.abas.map((x) => x.chave);
          const niveis = chaves.map((c) => nivelDe(valor, c));
          const daArea = niveis.every((n) => n === niveis[0]) ? niveis[0] : null;
          const vistas = niveis.filter((n) => n !== "nenhum").length;
          const varias = a.abas.length > 1;
          return (
            <div key={a.id} className={`rounded-lg border p-3 ${vistas ? "border-brand-200 bg-brand-50/40" : "bg-card"}`}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-neutro-900 flex-1 min-w-[8rem]">{a.label}</span>
                {varias && <span className="text-xs text-neutro-500 tnum">{daArea ? "" : "níveis diferentes · "}{vistas} de {chaves.length}</span>}
                <SeletorNivel valor={daArea} onChange={(n) => definir(chaves, n)} testid={`perm-area-${a.id}`} rotulo={`Nível em ${a.label}`} />
              </div>
              {varias && (
                <div className="mt-2 ml-3 pl-3 border-l space-y-1.5">
                  {a.abas.map((x) => (
                    <div key={x.chave} className="flex flex-wrap items-center gap-2 text-sm text-neutro-700">
                      <span className="flex-1 min-w-[8rem]">{x.label}</span>
                      <SeletorNivel valor={nivelDe(valor, x.chave)} onChange={(n) => definir([x.chave], n)} testid={`perm-${x.chave}`} rotulo={`Nível em ${x.label}`} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function UsuarioDialog({ aberto, usuario, eu, onFechar, onSalvo }) {
  const api = useApi();
  const editando = !!usuario?.id;
  const [f, setF] = useState({ nome: "", email: "", senha: "", papel: "usuario", permissoes: [], edicao: [] });
  const [ver, setVer] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [chave, setChave] = useState(null);
  // preenche o formulário toda vez que o diálogo abre para outro usuário
  const k = aberto ? usuario?.id || "novo" : null;
  if (k !== chave) {
    setChave(k);
    setF({ nome: usuario?.nome || "", email: usuario?.email || "", senha: "", papel: usuario?.papel || "usuario",
      permissoes: usuario?.papel === "admin" ? [] : usuario?.permissoes || [], edicao: usuario?.papel === "admin" ? [] : usuario?.edicao || [] });
    setVer(false);
  }
  const set = (c) => (e) => setF((x) => ({ ...x, [c]: e.target.value }));
  const admin = f.papel === "admin";
  const souEu = editando && usuario.id === eu?.id;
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
      <DialogContent className="sm:max-w-2xl max-h-[92vh] overflow-y-auto">
        <form onSubmit={salvar}>
          <DialogHeader>
            <DialogTitle>{editando ? "Editar usuário" : "Novo usuário"}</DialogTitle>
            <DialogDescription>{editando ? "Deixe a senha em branco para manter a atual." : "A pessoa entra no sistema com este e-mail e senha."}</DialogDescription>
          </DialogHeader>
          <div className="space-y-5 py-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="u-nome">Nome</Label>
                <Input id="u-nome" value={f.nome} onChange={set("nome")} autoComplete="off" data-testid="usuario-nome" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="u-email">E-mail</Label>
                <Input id="u-email" type="email" value={f.email} onChange={set("email")} autoComplete="off" data-testid="usuario-email" />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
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

            <div className="border-t pt-4 space-y-4">
              <label className={`flex items-start gap-3 rounded-lg border p-3 ${admin ? "border-argila-200 bg-argila-50" : ""} ${souEu ? "opacity-70" : "cursor-pointer"}`}>
                <Switch checked={admin} disabled={souEu} onCheckedChange={(v) => setF((x) => ({ ...x, papel: v ? "admin" : "usuario" }))} data-testid="usuario-admin" className="mt-0.5" />
                <span>
                  <span className="block text-sm font-semibold text-neutro-900">Administrador</span>
                  <span className="block text-xs text-neutro-500">
                    {souEu ? "Você não pode tirar o seu próprio acesso de administrador." : "Vê e edita todas as áreas, e cria e altera usuários."}
                  </span>
                </span>
              </label>
              {!admin && <EditorPermissoes valor={f} onChange={(p) => setF((x) => ({ ...x, ...p }))} />}
              {!admin && !f.permissoes.length && (
                <p className="text-xs text-amber-700">Sem nenhuma aba marcada, a pessoa entra no sistema mas não vê nada.</p>
              )}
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
      <PageHeader title="Usuários" subtitle="Quem pode entrar no sistema e o que cada um vê e edita. Só administradores criam e alteram usuários.">
        <Button onClick={() => setDialogo({})} data-testid="usuario-novo"><Plus className="h-4 w-4" />Novo usuário</Button>
      </PageHeader>

      {error && <p className="text-sm text-red-600">{errMsg(error)}</p>}
      {!usuarios && !error && <p className="text-sm text-neutro-500">Carregando...</p>}
      {usuarios && (
        <Card className="shadow-none">
          <CardContent className="p-0">
            <ul className="divide-y">
              {usuarios.map((u) => {
                const acesso = u.papel === "admin" ? null : resumoAcesso(u.permissoes || [], u.edicao || []);
                return (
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
                      {acesso && (
                        <div className={`mt-1 text-xs ${acesso.length ? "text-neutro-600" : "text-amber-700"}`} data-testid="usuario-acesso">
                          {acesso.length ? <>Vê: {acesso.join(" · ")}</> : "Nenhuma área liberada"}
                        </div>
                      )}
                    </div>
                    <span className="hidden md:block text-xs text-neutro-500 whitespace-nowrap">desde {dataBR(u.criado_em)}</span>
                    <div className="flex shrink-0 gap-1">
                      <Button variant="ghost" size="icon" onClick={() => setDialogo(u)} aria-label={`Editar ${u.nome}`} title="Editar"><Pencil className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" onClick={() => setApagar(u)} disabled={u.id === eu?.id}
                        aria-label={`Apagar ${u.nome}`} title={u.id === eu?.id ? "Você não pode apagar o seu próprio usuário" : "Apagar"}
                        className="text-neutro-500 hover:text-red-600"><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      )}

      <UsuarioDialog aberto={!!dialogo} usuario={dialogo} eu={eu} onFechar={() => setDialogo(null)} onSalvo={() => { setDialogo(null); reload(); }} />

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
