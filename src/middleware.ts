import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // manifest.webmanifest と sw.js はログイン不要で配信する。
  // （ブラウザはマニフェストをCookie無しで取得するため、認証対象にすると
  //   /login へリダイレクトされてPWAとしてインストールできなくなる）
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
