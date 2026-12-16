import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // いま読み込んでいる画面の版（古い画面を開きっぱなしにしていたら読み込み直す：VersionWatch）
  env: { NEXT_PUBLIC_BUILD_ID: process.env.VERCEL_GIT_COMMIT_SHA ?? "dev" },
  experimental: {
    // 一度開いた画面を30秒間はそのまま使い回し、戻る・行き来するときにサーバーを待たない
    // （学習記録は画面の中で読み込むので、古くなることはない）
    staleTimes: { dynamic: 30 },
  },
};

export default nextConfig;
