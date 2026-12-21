"use client";
import { AlertTriangle, Inbox, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SkeletonLinhas } from "@/components/ui/skeleton";
import { errMsg } from "@/lib/api";

/**
 * Estados padrão de qualquer tela: carregando, erro e vazio. Use no lugar de "Carregando..." e "Nenhum...".
 *
 *   const { data, error, reload } = useResource("/coisas");
 *   <Estado data={data} error={error} reload={reload} vazio={!data?.length && { titulo: "Nenhuma coisa ainda" }}>
 *     {(d) => <Lista itens={d} />}
 *   </Estado>
 */
export function Estado({ data, error, reload, carregando, vazio, children }) {
  if (error) return <EstadoErro erro={error} onTentar={reload} />;
  if (data == null) return carregando ?? <SkeletonLinhas />;
  if (vazio) return <EstadoVazio {...(vazio === true ? {} : vazio)} />;
  return typeof children === "function" ? children(data) : children;
}

/** Falha ao carregar: explica e oferece tentar de novo (a tela nunca fica presa em "Carregando..."). */
export function EstadoErro({ erro, onTentar, compacto = false }) {
  return (
    <div role="alert" data-testid="estado-erro"
      className={`flex ${compacto ? "items-center gap-3 p-3" : "flex-col items-center text-center gap-3 p-8"} rounded-2xl border border-red-200 bg-red-50 animate-in fade-in zoom-in-95 duration-300`}>
      <span className="grid place-items-center h-10 w-10 shrink-0 rounded-xl bg-red-100 text-red-600"><AlertTriangle className="h-5 w-5" /></span>
      <div className={compacto ? "flex-1 min-w-0" : ""}>
        <p className="text-sm font-semibold text-red-800">Não foi possível carregar.</p>
        <p className="text-sm text-red-700/90">{errMsg(erro)}</p>
      </div>
      {onTentar && (
        <Button type="button" variant="outline" size="sm" onClick={() => onTentar()} className="border-red-200 bg-white text-red-700 hover:bg-red-100" data-testid="tentar-de-novo">
          <RotateCw className="h-4 w-4" />Tentar de novo
        </Button>
      )}
    </div>
  );
}

/** Nada para mostrar: ícone, título, texto curto e uma ação opcional (envolva a ação em <SoEdicao> se ela gravar). */
export function EstadoVazio({ icone: Icone = Inbox, titulo = "Nada por aqui ainda", texto, acao, compacto = false, testid = "estado-vazio" }) {
  return (
    <div data-testid={testid} className={`flex flex-col items-center text-center ${compacto ? "gap-2 py-6" : "gap-3 py-12"} animate-in fade-in duration-500`}>
      <span className={`grid place-items-center rounded-2xl bg-neutro-100 text-neutro-400 motion-safe:animate-in motion-safe:zoom-in-50 motion-safe:spin-in-12 duration-500 ${compacto ? "h-10 w-10" : "h-14 w-14"}`}>
        <Icone className={compacto ? "h-5 w-5" : "h-7 w-7"} />
      </span>
      <div>
        <p className="text-sm font-semibold text-neutro-800">{titulo}</p>
        {texto && <p className="mt-0.5 text-sm text-neutro-500 max-w-sm">{texto}</p>}
      </div>
      {acao}
    </div>
  );
}
