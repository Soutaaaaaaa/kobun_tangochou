import { redirect } from "next/navigation";
import ProgressProvider from "@/components/ProgressProvider";
import { createClient } from "@/lib/supabase/server";

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select("username,is_admin").eq("id", claims.sub).maybeSingle();
  const username = profile?.username ?? (claims.user_metadata?.username as string | undefined) ?? "";

  return (
    <ProgressProvider userId={claims.sub} username={username} isAdmin={!!profile?.is_admin}>
      {children}
    </ProgressProvider>
  );
}
