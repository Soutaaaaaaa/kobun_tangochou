export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/**
 * Supabase Auth はメールアドレスが必須なので、アカウント名から内部用のアドレスを作る。
 * 実在しないドメインで、メールは送られない（Supabase 側で「Confirm email」をオフにしておく）。
 */
export const AUTH_EMAIL_DOMAIN = process.env.NEXT_PUBLIC_AUTH_EMAIL_DOMAIN || "kobun-tango.local";
export const usernameToEmail = (username: string) => `${username.toLowerCase()}@${AUTH_EMAIL_DOMAIN}`;
export const USERNAME_RE = /^[a-z0-9_]{3,20}$/;

/**
 * ログイン状態（Cookie）の保存設定。クライアント・サーバー・middleware で同じものを使う。
 * これを渡さないと保存期間などが場所ごとにばらつき、しばらくすると再ログインが必要になることがある。
 * ・maxAge 400日：ブラウザや iPhone のホーム画面アプリを閉じても、次に開いたときログインしたまま
 *   （400日はブラウザが Cookie に許す最長）
 * ・sameSite lax：ふつうのリンクからの移動では送られる
 * ・secure：本番（https）だけ。localhost（http）では付けない（付けると Cookie が保存されない）
 */
export const COOKIE_OPTIONS = {
  maxAge: 400 * 24 * 60 * 60,
  sameSite: "lax" as const,
  path: "/",
  secure: process.env.NODE_ENV === "production",
};
