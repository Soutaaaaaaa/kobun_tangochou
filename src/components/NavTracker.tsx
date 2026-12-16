"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { notePath } from "@/lib/nav-history";

/** アプリの中でたどった画面を覚える（lib/nav-history.ts） */
export default function NavTracker() {
  const pathname = usePathname();
  useEffect(() => {
    notePath(pathname);
  }, [pathname]);
  return null;
}
