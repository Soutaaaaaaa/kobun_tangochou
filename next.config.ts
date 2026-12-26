import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // いま読み込んでいる画面の版（古い画面を開きっぱなしにしていたら読み込み直す：VersionWatch）
  env: { NEXT_PUBLIC_BUILD_ID: process.env.VERCEL_GIT_COMMIT_SHA ?? "dev" },
  experimental: {
    // 一度開いた・先読みした画面を1日はそのまま使い回し、行き来するときにサーバーを待たない
    // （届くのは画面の骨組みだけ。学習記録は画面の中で読み込むので、古くなることはない）
    staleTimes: { dynamic: 86400, static: 86400 },
  },
};

export default nextConfig;
