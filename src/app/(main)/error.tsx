"use client";

/** 画面の表示に失敗したとき。何も出さないと真っ白になるので、わけと戻り方を出す（学習記録や討伐の続きは、1枚ごとに保存ずみ） */
export default function ErrorPage({ error }: { error: Error }) {
  return (
    <div className="mx-auto grid min-h-[80vh] max-w-[420px] content-center gap-4 px-5 text-center">
      <h1 className="text-lg font-bold">画面を表示できませんでした</h1>
      <p>ここまでの記録は残っています。読み込み直すと続けられます。</p>
      <button className="btn btn-primary" onClick={() => window.location.reload()}>
        読み込み直す
      </button>
      <button className="btn" onClick={() => window.location.assign("/")}>
        トップへ
      </button>
      <p className="break-all text-xs opacity-70">{error.message.slice(0, 200)}</p>
    </div>
  );
}
