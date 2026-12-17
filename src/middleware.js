import { NextResponse } from "next/server";

// Sem o cookie de sessão, qualquer página manda para o login (a API confere a sessão de verdade).
export function middleware(req) {
  if (req.cookies.get("fh_sessao")) return NextResponse.next();
  const url = req.nextUrl.clone();
  const volta = req.nextUrl.pathname + req.nextUrl.search;
  url.pathname = "/login";
  url.search = volta && volta !== "/" ? `?volta=${encodeURIComponent(volta)}` : "";
  return NextResponse.redirect(url);
}

export const config = {
  // tudo, menos o login, a API (tem a própria checagem) e os arquivos do site
  matcher: ["/((?!login|api|_next/static|_next/image|icon\\.png|icon\\.svg|favicon\\.ico|logo-forma-home\\.png).*)"],
};
