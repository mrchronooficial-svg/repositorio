import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;

  // Rotas públicas - não precisa autenticação
  const publicPaths = ["/", "/login"];
  const isPublicPath = publicPaths.includes(path);
  const isApiAuth = path.startsWith("/api/auth");
  const isApiTrpc = path.startsWith("/api/trpc");
  const isCatalogo = path === "/catalogo" || path.startsWith("/catalogo/");
  const isReels = path === "/reels" || path.startsWith("/reels/");
  const isWatchFit = path.startsWith("/watch-fit");
  const isComunidadeVip = path.startsWith("/comunidade-vip");
  const isStaticFile = path.startsWith("/_next") || path.includes(".");

  // Permitir rotas públicas, catálogo, watch-fit, comunidade-vip, API e arquivos estáticos
  if (
    isPublicPath ||
    isApiAuth ||
    isApiTrpc ||
    isCatalogo ||
    isReels ||
    isWatchFit ||
    isComunidadeVip ||
    isStaticFile
  ) {
    return NextResponse.next();
  }

  // Verificar cookie de sessão do Better Auth
  // Em produção (HTTPS), o cookie tem prefixo __Secure-
  const sessionCookie = request.cookies.get("__Secure-better-auth.session_token")
    || request.cookies.get("better-auth.session_token");

  // Sem sessão, redireciona para login
  if (!sessionCookie) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", path);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - api/reels-upload (valida a sessao na propria rota; o middleware
     *   cortaria o corpo da requisicao em 10MB)
     */
    "/((?!_next/static|_next/image|favicon.ico|api/reels-upload).*)",
  ],
};
