"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { canGoBackInApp } from "@/lib/nav-history";

/** compact：クイズ・単語カード・タイムアタックなど学習中の画面。上の帯を低くして、問題を広く見せる */
type Props = { title: string; back?: string; right?: React.ReactNode; compact?: boolean };

export default function AppBar({ title, back, right, compact }: Props) {
  const router = useRouter();
  return (
    <>
      {/* 上の帯は sticky ではなく fixed で止める。iPhone では sticky の帯がスクロールに1〜2px 遅れてついてきて、
          上の時計の部分（.status-strip、fixed）との間で震えて見えるため。帯の高さの分は下の空きで確保する */}
      <header
        className="fixed inset-x-0 top-[var(--top)] z-10 border-b border-line px-[max(16px,env(safe-area-inset-left))] bg-surface"
      >
        <div className={`mx-auto flex max-w-[640px] items-center gap-2 ${compact ? "h-10" : "h-[52px]"}`}>
          {back && (
            <Link prefetch
              href={back}
              onClick={(e) => {
                if (canGoBackInApp()) {
                  e.preventDefault();
                  router.back();
                }
              }}
              className={`press -ml-1 flex shrink-0 items-center gap-0.5 rounded-xl pl-1 pr-3 font-bold text-ai hover:bg-ai-soft ${compact ? "h-9 text-sm" : "h-10 text-[15px]"}`}
            >
              <svg viewBox="0 0 24 24" className={compact ? "h-5 w-5" : "h-[22px] w-[22px]"} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M15 18l-6-6 6-6" />
              </svg>
              戻る
            </Link>
          )}
          <h1 className={`min-w-0 flex-1 truncate font-bold ${compact ? "text-sm" : "text-base"}`}>{title}</h1>
          {right}
        </div>
      </header>
      <div aria-hidden className={compact ? "h-[41px]" : "h-[53px]"} />
    </>
  );
}

export function Page({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex max-w-[640px] flex-col gap-4 px-[max(16px,env(safe-area-inset-left))] pb-10 pt-4">
      {children}
    </main>
  );
}
