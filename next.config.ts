import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // 一度開いた画面を30秒間はそのまま使い回し、戻る・行き来するときにサーバーを待たない
    // （学習記録は画面の中で読み込むので、古くなることはない）
    staleTimes: { dynamic: 30 },
  },
};

export default nextConfig;
