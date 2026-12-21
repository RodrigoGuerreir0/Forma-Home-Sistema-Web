// Abas do sistema e a chave de permissão de cada uma.
// As chaves precisam bater com src/auth/permissoes.ts da API, que é quem barra de verdade.
// Página nova: acrescente aqui (e na API) — página que não está aqui só o administrador abre.

export const AREAS = [
  { id: "dashboard", label: "Dashboard", abas: [["dashboard", "Dashboard", "/"]] },
  { id: "insumos", label: "Insumos", abas: [["insumos", "Insumos", "/insumos"]] },
  { id: "produtos", label: "Produtos", abas: [["produtos", "Produtos", "/produtos"]] },
  { id: "baixa", label: "Baixa manual", abas: [["baixa", "Baixa manual", "/baixa"]] },
  {
    id: "movimentacoes", label: "Movimentações e CMV", abas: [
      ["movimentacoes.lista", "Movimentações", "/movimentacoes"],
      ["movimentacoes.cmv", "CMV e custos", "/movimentacoes/cmv"],
    ],
  },
  {
    id: "producao", label: "Produção", abas: [
      ["producao.impressoras", "Impressoras", "/producao/impressoras"],
      ["producao.estoque", "Estoque de vasos", "/producao/estoque"],
      ["producao.lancar", "Lançar produção", "/producao/lancar"],
      ["producao.baixa", "Baixa de vasos", "/producao/baixa"],
      ["producao.historico", "Histórico", "/producao/historico"],
      ["producao.cadastros", "Modelos, cores e impressoras", "/producao/cadastros"],
    ],
  },
  {
    id: "vendas", label: "Receita de vendas", abas: [
      ["vendas.painel", "Painel de vendas", "/vendas/painel"],
      ["vendas.notas", "Notas fiscais", "/vendas/notas"],
      ["vendas.importar", "Importar XML (UpSeller)", "/vendas/importar"],
    ],
  },
  {
    id: "financeiro", label: "Financeiro", abas: [
      ["financeiro.visao-geral", "Visão geral", "/financeiro"],
      ["financeiro.lancamentos", "Lançamentos", "/financeiro/lancamentos"],
      ["financeiro.importar", "Importar extrato", "/financeiro/importar"],
      ["financeiro.extratos-pdf", "Extratos em PDF", "/financeiro/extratos-pdf"],
      ["financeiro.cartoes", "Cartões", "/financeiro/cartoes"],
      ["financeiro.contas-pagar", "Contas a pagar", "/financeiro/contas-pagar"],
      ["financeiro.boletos", "Boletos (DDA)", "/financeiro/boletos"],
      ["financeiro.cadastros", "Contas e categorias", "/financeiro/cadastros"],
    ],
  },
  {
    id: "contabilidade", label: "Contabilidade", abas: [
      ["contabilidade.dre", "DRE", "/contabilidade/dre"],
      ["contabilidade.balancete", "Balancete", "/contabilidade/balancete"],
      ["contabilidade.conferencia", "Conferência", "/contabilidade/conferencia"],
      ["contabilidade.imobilizado", "Imobilizado", "/contabilidade/imobilizado"],
      ["contabilidade.plano", "Plano de contas", "/contabilidade/plano"],
      ["contabilidade.abertura", "Saldos de abertura", "/contabilidade/abertura"],
    ],
  },
  {
    id: "fiscal", label: "Fiscal", abas: [
      ["fiscal.notas", "Notas recebidas", "/fiscal/notas"],
      ["fiscal.importar-xml", "Importar XML", "/fiscal/importar-xml"],
      ["fiscal.certificado", "Certificado digital", "/fiscal/certificado"],
    ],
  },
].map((a) => ({ ...a, abas: a.abas.map(([chave, label, caminho]) => ({ chave, label, caminho })) }));

export const TODAS_CHAVES = AREAS.flatMap((a) => a.abas.map((x) => x.chave));

// endereços que só redirecionam para a primeira aba da área (ou endereço antigo)
const RAIZES = { "/producao": "producao", "/vendas": "vendas", "/contabilidade": "contabilidade", "/fiscal": "fiscal", "/importar-xml": "fiscal" };
// páginas só de administrador
const SO_ADMIN = ["/usuarios"];

const limpar = (p) => (p.length > 1 ? p.replace(/\/+$/, "") : p);

/** Permissões efetivas do usuário logado (administrador: todas). */
export function permissoesDe(usuario) {
  if (!usuario) return [];
  return usuario.papel === "admin" ? TODAS_CHAVES : usuario.permissoes || [];
}

/** Abas que o usuário pode editar (administrador: todas). Toda aba editável também é visível. */
export function edicaoDe(usuario) {
  if (!usuario) return [];
  return usuario.papel === "admin" ? TODAS_CHAVES : usuario.edicao || [];
}

/** Chave da aba de um endereço (ex.: "/financeiro/cartoes" -> "financeiro.cartoes"), ou null. */
export function chaveDoCaminho(caminho) {
  const p = limpar(caminho);
  return AREAS.flatMap((a) => a.abas).find((x) => x.caminho === p)?.chave || null;
}

/** O usuário pode alterar dados nesta página? Quem só vê a aba consulta, mas não cria, altera nem apaga. */
export function podeEditar(usuario, caminho) {
  if (!usuario) return false;
  if (usuario.papel === "admin") return true;
  const chave = chaveDoCaminho(caminho);
  return !!chave && edicaoDe(usuario).includes(chave);
}

/** Endereço que existe no sistema? (desconhecido mostra a página 404, para qualquer usuário) */
export function rotaConhecida(caminho) {
  const p = limpar(caminho);
  return !!RAIZES[p] || SO_ADMIN.includes(p) || p === "/login" || AREAS.some((a) => a.abas.some((x) => x.caminho === p || (x.caminho !== "/" && p.startsWith(x.caminho + "/"))));
}

/** O usuário pode abrir este endereço do site? Endereço desconhecido: só administrador. */
export function podeAbrir(usuario, caminho) {
  if (!usuario) return false;
  if (usuario.papel === "admin") return true;
  const p = limpar(caminho);
  if (SO_ADMIN.includes(p)) return false;
  const perms = permissoesDe(usuario);
  if (RAIZES[p]) return AREAS.find((a) => a.id === RAIZES[p]).abas.some((x) => perms.includes(x.chave));
  const aba = AREAS.flatMap((a) => a.abas).find((x) => x.caminho === p);
  return !!aba && perms.includes(aba.chave);
}

/** Abas que o usuário vê numa área. */
export function abasVisiveis(usuario, areaId) {
  const perms = permissoesDe(usuario);
  return (AREAS.find((a) => a.id === areaId)?.abas || []).filter((x) => perms.includes(x.chave));
}

/** Para onde mandar quem não pode abrir um endereço: primeira aba liberada da mesma área, senão a primeira de todas. */
export function destinoPermitido(usuario, caminho = "/") {
  const p = limpar(caminho);
  const area = RAIZES[p] || AREAS.find((a) => a.abas.some((x) => x.caminho === p || (x.caminho !== "/" && p.startsWith(x.caminho + "/"))))?.id;
  const daArea = area ? abasVisiveis(usuario, area)[0] : null;
  if (daArea) return daArea.caminho;
  for (const a of AREAS) {
    const x = abasVisiveis(usuario, a.id)[0];
    if (x) return x.caminho;
  }
  return null; // nenhuma aba liberada
}
