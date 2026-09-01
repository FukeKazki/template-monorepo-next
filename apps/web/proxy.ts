import { getSessionCookie } from "better-auth/cookies";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * セッションクッキーの「有無」だけを見る楽観的なガード。
 *
 * proxy は全リクエストの前段で走るためDBアクセスを持ち込まない。
 * クッキーの署名検証やセッションの有効性は確認しないので、これは
 * 「未ログインのユーザーに保護ページのシェルを配信しない」ための足切りに過ぎない。
 * 実際の認証は各ルートのServer Component側（(personal)/layout.tsx の PersonalGuard など）で行う。
 */
export function proxy(request: NextRequest) {
  if (getSessionCookie(request)) return NextResponse.next();

  return NextResponse.redirect(new URL("/auth/sign-in", request.url));
}

export const config = {
  matcher: ["/", "/posts/:path*", "/settings/:path*"],
};
